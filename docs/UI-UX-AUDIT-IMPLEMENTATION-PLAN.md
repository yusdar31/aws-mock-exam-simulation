# Audit UI/UX dan rencana implementasi AWS Exam Studio

| Informasi | Detail |
| --- | --- |
| Versi | 1.0 |
| Proyek | `aws-mock-exam-simulation` |
| Tanggal audit | 22 Desember 2026 |
| Fokus | Pengalaman peserta SAA-C03 di desktop dan mobile |
| Metode | Playwright, Google Chrome, Chrome DevTools Protocol (CDP) |
| Stack | React, TypeScript, Vite |
| Status | Rencana implementasi; belum diimplementasikan |
| Perubahan aplikasi saat audit | Tidak ada perubahan kode |

## 1. Ringkasan

Alur dasar simulasi SAA sudah dapat digunakan. Peserta dapat masuk sebagai tamu, memilih SAA-C03, memulai simulasi, memilih jawaban, menandai soal, dan berpindah antarsoal.

Prioritas perbaikan adalah pemilihan sertifikasi yang jelas, keterbacaan pilihan jawaban mobile, dan konfigurasi yang lebih ringkas. Informasi aturan simulasi, status bank soal, dan target latihan juga perlu diperjelas.

Implementasi harus mempertahankan progres tersimpan, recovery sesi, deadline absolut, cross-tab locking, dan perlindungan submit ganda. Redesign tidak mencakup penggantian engine ujian.

## 2. Cakupan dan batasan audit

### Environment

| Parameter | Desktop | Mobile |
| --- | --- | --- |
| Browser | Google Chrome | Google Chrome |
| Viewport | 1366 x 768 | 375 x 667 |
| Input | Mouse | Touch emulation |
| Akses | Tamu | Tamu |
| Bahasa UI | Indonesia | Indonesia |
| Sertifikasi | SAA-C03 | SAA-C03 |
| Mode | Simulasi penuh | Simulasi penuh |
| Konfigurasi | 65 soal, 130 menit | 65 soal, 130 menit |

### Aktivitas yang diuji

- Membuka landing page dan masuk tanpa akun.
- Memilih SAA-C03 dan simulasi penuh.
- Memulai sesi, memilih jawaban, dan menandai soal.
- Berpindah ke soal berikutnya dan kembali.

### Kualitas bukti

Screenshot berhasil dibuat, tetapi belum diperiksa secara visual langsung dalam sesi audit. Pengamatan didukung oleh teks halaman, posisi elemen, focus state, interaksi Playwright, dan layout metrics CDP.

Pengukuran yang menunjukkan irisan posisi elemen belum membuktikan clipping atau hambatan klik. Temuan tersebut harus direproduksi menggunakan visual inspection dan hit testing sebelum dinyatakan sebagai bug terkonfirmasi.

Audit menggunakan CDP dari Playwright, bukan pemeriksaan manual panel Chrome DevTools. Lighthouse, Core Web Vitals, contrast ratio, dan screen reader belum diukur dalam audit ini.

Bagian berikut belum diuji menyeluruh: penyelesaian 65 soal, multiple-response, navigator, submit, hasil, recovery, expiry, dark mode, dan perangkat mobile fisik. Ketiadaan temuan pada bagian tersebut tidak berarti sudah lulus audit.

## 3. Temuan berprioritas

P1 berpotensi mengganggu pengerjaan atau pemilihan ujian. P2 mengurangi kejelasan dan efisiensi. P3 merupakan penyempurnaan setelah masalah utama ditangani. Prioritas menunjukkan urutan tindak lanjut; tidak semua temuan merupakan bug.

| ID | Prioritas | Temuan | Status bukti | Dampak ke peserta |
| --- | --- | --- | --- | --- |
| AUD-01 | P1 | Pilihan terakhir berpotensi bersinggungan dengan navigasi mobile | Indikasi terukur; perlu visual inspection dan hit testing | Pilihan berisiko tidak terbaca atau tidak dapat ditekan secara utuh |
| AUD-02 | P1 | Alur tamu membuka CLF-C02 secara default | Teramati | Peserta SAA dapat memulai sertifikasi yang tidak sesuai |
| AUD-03 | P2 | Halaman konfigurasi terlalu panjang | Terukur; masalah usability yang perlu divalidasi | Banyak informasi harus dipilah sebelum mulai |
| AUD-04 | P2 | Simulasi langsung dimulai setelah tombol start ditekan | Teramati; rekomendasi UX | Timer dapat berjalan sebelum peserta siap |
| AUD-05 | P2 | Status bank soal menggunakan istilah internal | Teramati di environment lokal | Peserta sulit memahami apakah sesi tetap dapat digunakan |
| AUD-06 | P2 | Target akurasi dapat dianggap sebagai indikator kelulusan | Risiko interpretasi; belum diuji dengan peserta | Kesiapan sertifikasi dapat dinilai secara keliru |
| AUD-07 | P3 | Beberapa CTA masuk memiliki tujuan serupa | Teramati; rekomendasi desain | Pengguna perlu memahami perbedaan jalur masuk |
| AUD-08 | P3 | Toolbar anotasi memakai ruang yang bernilai pada mobile | Teramati; rekomendasi desain | Ruang membaca skenario dan pilihan berkurang |

### AUD-01: Ruang pilihan jawaban mobile

Pada satu soal, pengukuran menghasilkan posisi berikut:

| Elemen | Posisi atas | Tinggi | Posisi bawah |
| --- | --- | --- | --- |
| Pilihan D | 554 px | 79 px | 633 px |
| Tombol Berikutnya | 617 px | 44 px | 661 px |

Terdapat irisan vertikal 16 px. Posisi horizontal, clipping, scroll container, dan area klik masih perlu diperiksa. Kondisi ini tidak boleh langsung dinyatakan sebagai overlap visual terkonfirmasi.

Saran: pastikan konten dapat digulir hingga seluruh pilihan terakhir berada di atas navigation bar. Perhitungkan tinggi footer, text enlargement, dan `safe-area-inset-bottom`.

Bukti: `375-5.png`, `375-7.png`; pembanding desktop `1366-5.png`.

### AUD-02: Default sertifikasi

CTA "Coba 10 soal tanpa akun" membuka konfigurasi dengan CLF-C02 sebagai pilihan awal. Pada mobile, tombol SAA-C03 berada sekitar `y = 844 px`, di luar viewport awal setinggi 667 px.

Saran: minta pengguna baru memilih sertifikasi secara eksplisit. Pengguna kembali boleh memakai pilihan terakhir selama nama sertifikasi terlihat jelas dan mudah diganti.

Bukti: `375-1.png`, `375-2.png`, `1366-1.png`, `1366-2.png`.

### AUD-03: Panjang konfigurasi

| Halaman | Tinggi desktop | Tinggi mobile |
| --- | --- | --- |
| Konfigurasi latihan | 1.964 px | 3.454 px |
| Konfigurasi simulasi | 1.745 px | 3.064 px |

Sticky CTA membantu akses start pada mobile. Namun, peserta masih harus memilah statistik, cakupan domain, status bank, dan rekomendasi belajar. Tinggi halaman sendiri tidak membuktikan kegagalan usability.

Saran: dahulukan sertifikasi, mode, bahasa soal, dan parameter wajib. Gunakan progressive disclosure untuk informasi pendukung tanpa menyembunyikan aturan penting.

Bukti: `375-3.png`, `375-4.png`, `1366-3.png`, `1366-4.png`.

### AUD-04 sampai AUD-08: Kejelasan dan efisiensi

| ID | Pengamatan | Saran | Bukti |
| --- | --- | --- | --- |
| AUD-04 | Start langsung membuka soal dengan timer 130:00 | Konfirmasi sertifikasi, jumlah soal, bahasa, durasi, dan aturan timer sebelum membuat deadline | `375-4.png`, `375-5.png`, `1366-5.png` |
| AUD-05 | Pesan "Menggunakan bank bawaan. Bank pusat belum tersedia." | Jelaskan apakah sesi dapat dimulai dan konsekuensi kegagalan sync; detail internal dapat dilipat | `375-3.png`, `1366-3.png` |
| AUD-06 | Target latihan 80% disertai disclaimer nonresmi | Gunakan istilah target latihan pribadi/internal; jangan menyatakan prediksi lulus | `375-3.png`, `1366-3.png` |
| AUD-07 | CTA tamu tersedia dalam beberapa bentuk | Tetapkan satu CTA tamu utama; bedakan login dan gabung kelas | `375-0.png`, `1366-0.png` |
| AUD-08 | Terdapat kontrol Pilih teks, Sorot, dan Hapus | Uji toolbar kontekstual atau expandable sambil mempertahankan keyboard access | `375-5.png`, `375-8.png` |

Status bank pada AUD-05 hanya berlaku pada environment lokal yang diuji. Kondisi production belum diverifikasi.

## 4. Bukti screenshot

Lokasi bukti awal: `C:/Users/LENOVO/AppData/Local/Temp/opencode/`.

| Tahap | Desktop | Mobile |
| --- | --- | --- |
| Landing | `1366-0.png` | `375-0.png` |
| Konfigurasi awal | `1366-1.png` | `375-1.png` |
| Memilih SAA | `1366-2.png` | `375-2.png` |
| Konfigurasi simulasi | `1366-3.png` | `375-3.png` |
| Bagian bawah konfigurasi | `1366-4.png` | `375-4.png` |
| Soal pertama | `1366-5.png` | `375-5.png` |
| Menandai soal | `1366-6.png` | `375-6.png` |
| Memilih jawaban | `1366-7.png` | `375-7.png` |
| Soal berikutnya | `1366-8.png` | `375-8.png` |
| Kembali ke soal pertama | `1366-9.png` | `375-9.png` |

Folder Temp bukan arsip permanen. Skrip audit menggunakan nama file yang sama pada beberapa percobaan, sehingga screenshot dapat berasal dari rerun dan soal acak yang berbeda. Setiap file harus diperiksa sebelum dijadikan bukti final. Pada tahap baseline, buat set bukti baru dengan nama deskriptif, timestamp, ID soal, dan konfigurasi browser.

## 5. Tujuan dan cakupan implementasi

| Tujuan | Acceptance criteria |
| --- | --- |
| Sertifikasi sesuai tujuan peserta | Pengguna baru memilih sertifikasi secara eksplisit sebelum memulai sesi |
| Persiapan lebih ringkas | Parameter wajib dan aksi start dapat digunakan tanpa membuka informasi pendukung |
| Jawaban nyaman dibaca | Seluruh opsi dapat dibaca dan ditekan tanpa tertutup elemen sticky |
| Aturan simulasi jelas | Peserta mengonfirmasi aturan sebelum attempt dan deadline dibuat |
| Hasil tidak menyesatkan | Tidak ada klaim skor resmi AWS atau jaminan lulus |
| Progres tetap aman | Tidak ada kehilangan jawaban, perubahan deadline, atau submit ganda akibat perubahan UI |

Termasuk: entry, konfigurasi, ruang ujian, pre-submit review, penyajian hasil, accessibility, dan regression testing.

Tidak termasuk: migrasi Next.js, perubahan soal/kunci jawaban, perubahan algoritma penilaian, proctoring, redesign dashboard pengajar, dan prediksi kelulusan AI. Perubahan backend hanya dilakukan jika ada kebutuhan konkret dan scope tambahan yang disepakati.

## 6. Arah desain

Ruang belajar harus memudahkan pemilihan aktivitas. Ruang ujian harus stabil dan memberi ruang untuk membaca skenario panjang serta membandingkan opsi.

- Gunakan hierarchy typography dan spacing untuk memandu perhatian.
- Pertahankan pola existing yang sudah dipahami pengguna.
- Gunakan warna untuk aksi dan status yang bermakna; status tidak boleh bergantung pada warna saja.
- Hindari kartu seragam berlebihan, gradient dekoratif, dan statistik kosong yang dominan.
- Batasi motion di ruang ujian dan hormati `prefers-reduced-motion`.
- Pertahankan reading settings dan kenyamanan membaca saat teks diperbesar.
- Tinjau design system dan dokumen desain terbaru sebelum menentukan token.

Referensi lokal: `design-system/aws-exam-studio/MASTER.md`, `design-system/aws-exam-studio/pages/exam.md`, dan `docs/MINIMAL-DESIGN-2026-10-18.md`. Jika arahan historis bertentangan, periksa keputusan terbaru. Jangan mengembalikan width cap ruang ujian lama tanpa pengujian.

## 7. Strategi penggunaan skills

| Skill | Peran | Deliverable |
| --- | --- | --- |
| `frontend-design` dari Anthropic | Arah visual, typography, layout, dan kritik terhadap pola template | Design brief, wireframe desktop/mobile, token |
| `web-design-guidelines` dari Vercel | Review UI terhadap guideline yang tersedia | Temuan `file:line`, prioritas, dan status penyelesaian |
| `ui-ux-pro-max` opsional | Referensi terarah untuk masalah interaksi tertentu | Rekomendasi yang diverifikasi kesesuaiannya |
| `vercel-react-best-practices` dari Vercel | Review rendering, effects, event handling, bundle, dan data flow | Perbaikan relevan berdasarkan kebutuhan dan profiling |
| `humanizer` workspace | Review microcopy dan dokumentasi | Bahasa yang jelas dan konsisten |

Urutan: validasi baseline, arah visual, implementasi bertahap, review guideline/React, lalu browser testing dan visual review.

Sumber resmi diperiksa pada sesi perencanaan. Ketersediaan/install skill harus diverifikasi sebelum implementasi; dokumen ini tidak menyatakan seluruh skill sudah terpasang. Catat revisi guideline yang digunakan, baca bundled references, dan jangan mengklaim "100+ pemeriksaan lulus" tanpa hasil review.

- [Anthropic frontend-design](https://github.com/anthropics/skills/tree/main/skills/frontend-design)
- [Vercel web-design-guidelines](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines)
- [Vercel react-best-practices](https://github.com/vercel-labs/agent-skills/tree/main/skills/react-best-practices)

Panduan khusus Next.js, RSC, dan server actions tidak diterapkan pada aplikasi Vite. Jika panduan bertentangan, dahulukan integritas sesi, accessibility, kebutuhan peserta, konsistensi produk, lalu preferensi visual.

## 8. Rencana implementasi

| Tahap | Pekerjaan | Deliverable | Exit criteria |
| --- | --- | --- | --- |
| 0. Baseline | Reproduksi temuan; visual inspection; periksa clipping/hit target; inventarisasi state; jalankan test awal | Bukti baru dan daftar bug vs rekomendasi | Indikasi utama dipahami; hasil awal terdokumentasi |
| 1. Rancangan | Maksimal dua alternatif wireframe; hierarchy informasi; microcopy; token | Rancangan desktop/mobile | Arah dipilih sebelum coding; perubahan punya alasan terkait kebutuhan peserta |
| 2. Entry/setup | Pemilihan sertifikasi; CTA; konfigurasi ringkas; konfirmasi; pesan bank dan target | Alur persiapan baru | Cancel tidak membuat attempt/deadline; konfirmasi berulang tidak membuat sesi ganda |
| 3. Ruang ujian | Clearance opsi; scroll/sticky; navigator; focus; anotasi | Ruang ujian responsive | Opsi terbaca/tertekan; jawaban, flag, dan reading settings tetap aman |
| 4. Review/hasil | Ringkasan status soal; kembali ke soal; konfirmasi submit; hasil dan tindak lanjut | Alur selesai sampai hasil | Submit dan expiry tetap one-time; hasil tidak mengklaim skor resmi |
| 5. Quality gate | Review skills; automated/manual tests; DevTools profiling; visual comparison | Laporan verifikasi dan residual issues | Semua blocker selesai; bukti sebelum/sesudah diperiksa |

### Area kode

| Area | File utama |
| --- | --- |
| Entry | `src/screens/Auth.tsx` |
| Konfigurasi | `src/screens/Lobby.tsx` |
| Integrasi sesi | `src/App.tsx`, hanya jika diperlukan |
| Ruang ujian | `src/screens/Exam.tsx`, `src/screens/exam-session.css` |
| Hasil | `src/screens/Result.tsx` |
| Review | `src/components/QuestionReview.tsx`, `src/components/CompactReview.tsx` |
| Styles dan reading | `src/App.css`, `src/reading.css`, komponen reading terkait |

### Acceptance criteria khusus

- Pilihan sertifikasi terakhir boleh dipakai bagi pengguna kembali, tetapi harus terlihat dan dapat diganti.
- CTA yang menjanjikan 10 soal mempertahankan preset itu hingga pengguna sengaja menggantinya.
- Konfirmasi simulasi menyebut sertifikasi, bahasa soal, jumlah soal, durasi, dan waktu yang tetap berjalan setelah keluar.
- Pada scroll akhir, pilihan terakhir memiliki ruang aman dari navigation bar; uji opsi E, teks multiline, dan pembesaran teks.
- Status terjawab, belum dijawab, dan ditandai dapat dibedakan tanpa mengandalkan warna saja.
- Review sebelum submit menyediakan akses kembali ke soal dan menjelaskan jawaban kosong.
- Angka ketersediaan soal dan rekomendasi berasal dari data aktual, tanpa ukuran kesiapan baru yang tidak tervalidasi.

## 9. Perlindungan regresi

- Pertahankan IndexedDB, recovery reload/Back, dan progres lokal tamu.
- Pertahankan cross-tab lock dan konfirmasi penggantian sesi aktif.
- Pertahankan absolute deadline, expiry, dan one-time submission.
- Bahasa UI tidak mengubah bahasa soal atau mereset sesi.
- Pertahankan validasi jumlah soal, kapasitas bank, dan simulation blueprint.
- Pertahankan notes, bookmarks, flags, history, dan reading preferences.
- Jalur CLF, ACE, CCNA, dan kelas tidak boleh rusak akibat perubahan shared component.
- Jangan menambahkan library besar atau memoization menyeluruh tanpa kebutuhan terukur.

## 10. Matriks verifikasi

| Dimensi | Cakupan |
| --- | --- |
| Viewport | 360 x 640, 375 x 667, 390 x 844, tablet, 1366 x 768, mobile landscape |
| Konten | Skenario panjang, opsi multiline, opsi E, single-answer, multiple-response |
| Alur | Tamu, SAA, latihan/simulasi, jawab, flag, navigator, review, submit, hasil |
| Recovery | Reload, Back, tab kedua, keluar-masuk, penggantian sesi, expiry |
| Accessibility | Keyboard, focus, contrast, text enlargement, reduced motion, axe, screen reader terarah |
| Regresi | Sertifikasi lain, bahasa UI/soal, reading settings, notes, history |
| Performa | Profil render saat timer berjalan, pergantian soal, dan membuka navigator |

Target accessibility adalah WCAG 2.2 AA untuk alur yang berubah. Axe saja tidak membuktikan kepatuhan. Target interaksi utama minimal 44 x 44 CSS px, contrast teks normal minimal 4,5:1, dan focus tidak tertutup sticky UI. Timer tidak diumumkan screen reader setiap detik.

Gunakan `tests/browser.mjs`, `tests/usability-browser.mjs`, `tests/studio-browser.mjs`, `tests/review-quality-browser.mjs`, dan `tests/language-browser.mjs`. Tambahkan coverage SAA yang spesifik. Berdasarkan pemeriksaan saat perencanaan, `tests/reading-browser.mjs` belum dimasukkan ke `tests/run-browser.mjs`; verifikasi ulang dan jalankan secara eksplisit jika masih terpisah.

Perintah validasi: `npm test`, `npm run lint`, `npm run build`, dan `npm run test:browser`. Periksa prerequisite browser test sebelum menjalankannya. Build meregenerasi bank/output; tinjau diff dan jangan mencampur perubahan yang tidak terkait.

Ukur baseline bundle dan respons interaksi sebelum menetapkan batas regresi performa. Pemeriksaan DevTools mencakup render timer, scroll container, hit testing, dan network failure states yang relevan.

## 11. Definition of done

- Semua P1 telah divalidasi dan masalah yang terkonfirmasi ditangani.
- Perjalanan SAA sampai hasil lulus pengujian.
- Seluruh pilihan dapat dibaca serta ditekan pada skenario mobile yang diuji.
- Tidak ada kehilangan progres, deadline berubah, atau submit ganda akibat perubahan UI.
- Keyboard focus terlihat dan tidak terhalang.
- Tidak ada temuan axe critical/serious yang belum ditangani pada halaman yang berubah.
- Test, lint, build, dan browser regression lulus.
- Screenshot sebelum/sesudah pada viewport yang sama diperiksa secara visual.
- Hasil review guideline dicatat dengan file/line dan disposition.
- Residual issues, batasan pengujian, dan alasan penundaan terdokumentasi.

## 12. Paket pengerjaan dan risiko

Paket pertama mencakup tahap 0 sampai 3: validasi baseline, pemilihan sertifikasi, konfigurasi ringkas, konfirmasi start, dan ruang ujian mobile. Paket kedua mencakup review, hasil, dan verifikasi akhir. Regression test integritas sesi berlaku pada setiap paket.

| Risiko | Mitigasi |
| --- | --- |
| Temuan overlap ternyata tidak terjadi secara visual | Reproduksi dan hit testing sebelum mengubah layout |
| Konfirmasi start membuat deadline terlalu awal | Buat attempt/deadline hanya setelah konfirmasi final |
| Simplifikasi menyembunyikan aturan penting | Aturan timer dan ringkasan tetap terlihat sebelum start |
| Redesign merusak persisted state | Hindari perubahan schema; jika wajib, rancang migrasi dan test |
| Shared styling merusak sertifikasi lain | Jalankan regression lintas jalur dan ukuran layar |
| Arahan skill saling bertentangan | Dahulukan integritas, accessibility, dan kebutuhan peserta |

Estimasi waktu belum ditetapkan. Tetapkan setelah baseline dan rancangan dipilih; jangan menyamakan rekomendasi desain dengan bug yang sudah terbukti. Tidak ada implementasi aplikasi yang dilakukan sebagai bagian dari pembuatan dokumen ini.
