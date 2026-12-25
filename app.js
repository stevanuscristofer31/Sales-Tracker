/* ============================================================================
 *  DAP SALES TRACKER — LOGIKA APLIKASI (HP)
 *
 *  Isi berkas ini, berurutan:
 *    1. Alat bantu (format Rupiah, tanggal, penyimpanan di HP)
 *    2. Hubungan ke server (Google Apps Script) + antrean saat tanpa sinyal
 *    3. Layar hubungkan & layar masuk (PIN)
 *    4. Kerangka: kepala, navigasi bawah, tombol +
 *    5. Beranda (dashboard, grafik, wawasan)
 *    6. Riwayat (cari, filter, rincian, ubah, hapus)
 *    7. Formulir transaksi
 *    8. Laporan harian
 *    9. Akun (PIN, bagikan ke tim, antrean)
 *
 *  Tidak ada yang perlu diubah di sini. Pengaturan ada di config.js.
 * ========================================================================== */
(function () {
  'use strict';

  var VERSI = '1.3.0';
  var BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  var HR = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var WARNA_BRAND = { 'king koil': 'var(--seri-1)', 'florence': 'var(--seri-2)', 'serta': 'var(--seri-3)' };
  var LS = { api: 'dst_api', token: 'dst_token', user: 'dst_user', cache: 'dst_cache', antre: 'dst_antre', pref: 'dst_pref' };

  var app = document.getElementById('app');
  var akarLembar = document.getElementById('lembar-akar');
  var akarToast = document.getElementById('toast-akar');
  var elTip = document.getElementById('tip');

  /* ---------- keadaan aplikasi ---------- */
  var S = {
    api: '', demo: false, token: '', user: null, info: null,
    data: { trx: [], kunj: [] }, master: null, hariIni: isoLokal(new Date()),
    batasMundur: 3, sptBolehUbah: false,
    tab: 'beranda', sibuk: false, mengirim: false, pernahMuat: false,
    filter: { periode: 'bulan', dari: '', sampai: '', spt: '', dec: '', brand: '' }, tren: 'harian',
    rw: { q: '', brand: '', kat: '', dari: '', sampai: '', batas: 40 },
    hg: { q: '', brand: '', tipe: '', uk: '', maks: 0, batas: 20 },
    antre: [], pref: { dec: '', spt: '', sering: [] }, pasang: null,
    leads: null, ld: { q: '', status: '', per: 'bulan', batas: 40 }, target: []
  };
  var F = null;   // formulir transaksi yang sedang dibuka
  var H = null;   // formulir laporan harian yang sedang dibuka
  var M = null;   // layar masuk: { nama, pin, pesan }
  var L = null;   // formulir leads customer yang sedang dibuka

  /* ==========================================================================
   * 1. ALAT BANTU
   * ======================================================================== */
  function esc(s) {
    return String(s === null || s === undefined ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function titik(n) { return String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rp(n) { return (n < 0 ? '-' : '') + 'Rp ' + titik(n || 0); }
  function koma1(x) { return (Math.round(x * 10) / 10).toString().replace('.', ','); }
  function rpRingkas(n) {
    var a = Math.abs(n || 0), t = n < 0 ? '-' : '';
    if (a >= 1e9) return t + 'Rp ' + koma1(a / 1e9) + ' M';
    if (a >= 1e6) return t + 'Rp ' + koma1(a / 1e6) + ' jt';
    if (a >= 1e3) return t + 'Rp ' + Math.round(a / 1e3) + ' rb';
    return t + 'Rp ' + a;
  }
  function angkaSaja(s) { var d = String(s || '').replace(/[^0-9]/g, ''); return d ? Number(d) : 0; }
  function sm(a, b) { return String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase(); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function isoLokal(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function tgl(iso) { return new Date(iso + 'T00:00:00Z'); }
  function geser(iso, n) { return new Date(tgl(iso).getTime() + n * 86400000).toISOString().slice(0, 10); }
  function selisih(a, z) { return Math.round((tgl(z) - tgl(a)) / 86400000); }
  function tglPendek(iso) { var d = tgl(iso); return d.getUTCDate() + ' ' + BLN[d.getUTCMonth()]; }
  function tglLabel(iso) { var d = tgl(iso); return HR[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BLN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function tglPanjang(iso) { var d = tgl(iso); return HARI[d.getUTCDay()] + ', ' + d.getUTCDate() + ' ' + BULAN[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function labelYm(ym) { return BULAN[Number(ym.slice(5, 7)) - 1] + ' ' + ym.slice(0, 4); }
  function geserBulan(ym, n) { var y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return y + '-' + pad2(m + 1); }
  function hariDalamBulan(ym) { return new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate(); }
  function warnaBrand(b) { return WARNA_BRAND[String(b || '').toLowerCase()] || 'var(--seri-lain)'; }
  function simpan(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* penyimpanan penuh/diblokir: abaikan */ } }
  function ambil(k, d) { try { var v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function buang(k) { try { localStorage.removeItem(k); } catch (e) { /* abaikan */ } }
  function idBaru() { return 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function admin() { return !!S.user && S.user.peran === 'admin'; }
  function unik(arr) { var o = []; arr.forEach(function (x) { if (x && o.indexOf(x) < 0) o.push(x); }); return o; }

  var IK = {
    beranda: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 7h6V4h-6zM4 20h6v-3H4z"/></svg>',
    riwayat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    harian: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4"/></svg>',
    akun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5"/></svg>',
    harga: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/></svg>',
    salin: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
    tambah: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    segar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/></svg>',
    cari: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    awas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v5M12 16.5v.5M10.3 3.9L2.6 17a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>',
    naik: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>',
    turun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>',
    kotak: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8"/></svg>',
    piala: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8"/></svg>',
    kalender: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="16" height="15" rx="3"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
    struk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/></svg>',
    banding: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18l5-6 4 3 7-9M15 6h5v5"/></svg>',
    orang: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 19c1-3 3.5-4.5 6.5-4.5s5.5 1.5 6.5 4.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.5.7 2.5 2 3 4.200"/></svg>',
    leads: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 19.5c1-3.2 3.6-5 6.5-5s5.5 1.8 6.5 5M18.5 7.5v6M15.5 10.5h6"/></svg>',
    toko: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9l1.500-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"/></svg>'
  };

  function toast(pesan, jenis) {
    var el = document.createElement('div');
    akarToast.innerHTML = '';                              // satu pesan saja di layar
    el.className = 'toast ' + (jenis || 'ok');
    el.innerHTML = (jenis === 'gagal' ? IK.awas : IK.ok) + '<span>' + esc(pesan) + '</span>';
    akarToast.appendChild(el);
    setTimeout(function () { el.classList.add('pergi'); setTimeout(function () { el.remove(); }, 300); }, jenis === 'gagal' ? 5200 : 2800);
  }

  /* ==========================================================================
   * 2. HUBUNGAN KE SERVER + ANTREAN TANPA SINYAL
   * ======================================================================== */
  function galatJaringan(e) { return !e.kode; }      // galat dari server selalu punya kode

  function api(aksi, isi) {
    var badan = Object.assign({ aksi: aksi, token: S.token }, isi || {});
    if (S.demo) return window.DEMO_API(badan);
    // "text/plain" sengaja dipakai supaya browser tidak mengirim permintaan pendahuluan (preflight)
    // yang tidak didukung Apps Script. Isinya tetap JSON.
    return fetch(S.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(badan), redirect: 'follow' })
      .then(function (r) { return r.text(); })
      .then(function (teks) {
        var j;
        try { j = JSON.parse(teks); } catch (e) {
          var g = new Error('Jawaban server tidak dikenali. Periksa URL Web App dan pastikan aksesnya "Siapa saja".'); g.kode = 'JAWABAN'; throw g;
        }
        if (!j.ok) { var er = new Error(j.pesan || 'Gagal.'); er.kode = j.kode || 'GALAT'; throw er; }
        return j;
      });
  }

  function terima(res) {
    if (res.trx) S.data = { trx: res.trx, kunj: res.kunj || [] };
    if (res.master) S.master = res.master;
    if (res.info) S.info = res.info;
    if (res.pengguna) { S.user = res.pengguna; simpan(LS.user, S.user); }
    if (res.hariIni) S.hariIni = res.hariIni;
    if (res.batasMundur !== undefined) S.batasMundur = res.batasMundur;
    if (res.sptBolehUbah !== undefined) S.sptBolehUbah = res.sptBolehUbah;
    if (res.leads) S.leads = res.leads;
    if (res.target) S.target = res.target;
    S.pernahMuat = true;
    if (!S.demo) simpan(LS.cache, { nama: S.user && S.user.nama, data: S.data, master: S.master, info: S.info, hariIni: S.hariIni, batasMundur: S.batasMundur, sptBolehUbah: S.sptBolehUbah, leads: S.leads, target: S.target });
    if (res.peringatan) toast(res.peringatan, 'gagal');
  }

  function tanganiGalat(e, diam) {
    if (e.kode === 'SESI') { keluar(true); toast('Sesi berakhir. Silakan masuk lagi.', 'gagal'); return; }
    if (!diam) toast(galatJaringan(e) ? 'Tidak ada sambungan. Coba lagi saat sinyal kembali.' : e.message, 'gagal');
  }

  function muat(segar) {
    if (S.sibuk) return Promise.resolve();
    S.sibuk = true; gambarKepala();
    return api('data', { segar: !!segar }).then(function (res) {
      terima(res); S.sibuk = false; gambar();
      kirimAntre();
    }).catch(function (e) {
      S.sibuk = false; gambarKepala();
      tanganiGalat(e, S.pernahMuat && galatJaringan(e));
    });
  }

  function simpanAntre() { simpan(LS.antre, S.antre); }
  function antreMenunggu() { return S.antre.filter(function (x) { return !x.galat; }); }

  /** Mengirim ulang data yang tersimpan di HP saat tadi tidak ada sinyal. */
  function kirimAntre() {
    if (S.mengirim || !antreMenunggu().length || !S.token) return;
    S.mengirim = true;
    (function lanjut() {
      var x = antreMenunggu()[0];
      if (!x) { S.mengirim = false; gambar(); return; }
      api(x.aksi, x.isi).then(function (res) {
        S.antre.splice(S.antre.indexOf(x), 1); simpanAntre(); terima(res);
        if (!antreMenunggu().length) toast('Data yang tertunda sudah terkirim.');
        lanjut();
      }).catch(function (e) {
        if (e.kode === 'SESI') { S.mengirim = false; tanganiGalat(e); return; }
        if (galatJaringan(e) || e.kode === 'SIBUK') { S.mengirim = false; gambar(); return; }
        x.galat = e.message; simpanAntre(); lanjut();          // ditolak server: tahan, tampilkan di menu Akun
      });
    })();
  }

  /** Transaksi yang masih menunggu sinyal ditampilkan seperti transaksi biasa (bertanda "menunggu kirim"). */
  function trxAntre() {
    return S.antre.filter(function (x) { return x.aksi === 'trxSimpan'; }).map(function (x) {
      var t = x.isi.trx, items = t.items || [];
      var utama = items.slice().sort(function (a, b) { return b.q * b.h - a.q * a.h; })[0] || {};
      return {
        id: t.id, tunda: true, galat: x.galat || '', tgl: t.tgl, spt: t.spt, dec: t.dec, cust: t.cust, inv: t.inv || '', cat: t.cat || '',
        nilai: t.nilai, real: null, items: items, brand: utama.b || '', kat: utama.t || '',
        qty: items.reduce(function (a, i) { return a + i.q; }, 0),
        produk: items.map(function (i) { return (i.q > 1 ? i.q + ' pcs ' : '') + i.s + (i.t ? ' ' + (i.t === 'Mattress Only' ? 'MO' : i.t) : '') + (i.u ? ' ' + i.u : ''); }).join(' + ')
      };
    });
  }
  function semuaTrx() { return S.data.trx.concat(trxAntre()); }

  /* ==========================================================================
   * 3. LAYAR HUBUNGKAN & LAYAR MASUK
   * ======================================================================== */
  function merek() {
    return '<div class="merek"><img src="icon-192.png" alt=""><div><b>DAP Sales Tracker</b><span>Dekoruma O2O</span></div></div>';
  }

  function layarHubung(pesan) {
    app.innerHTML = '<div class="gerbang masuk-halus">' + merek() +
      '<h1>Hubungkan ke spreadsheet</h1>' +
      '<p class="sub">Tempel URL Web App dari Google Apps Script. Cukup sekali di HP ini.</p>' +
      '<div class="medan' + (pesan ? ' salah' : '') + '"><label for="url">URL Web App</label>' +
      '<input class="masukan" id="url" inputmode="url" autocomplete="off" autocapitalize="off" placeholder="https://script.google.com/macros/s/…/exec">' +
      (pesan ? '<div class="galat">' + esc(pesan) + '</div>' : '') + '</div>' +
      '<div style="height:14px"></div><button class="tombol utama-btn penuh" data-a="hubung">Hubungkan</button>' +
      '<p class="kaki">Belum punya URL-nya? Ikuti panduan setup, bagian "Deploy Apps Script".</p></div>';
  }

  function layarMasuk() {
    if (!M) M = { nama: '', pin: '', pesan: '', sibuk: false };
    var h = '<div class="gerbang">' + merek();
    if (!S.info) {
      h += '<div class="muat-awal" style="min-height:50dvh"><div class="putar"></div><p>Menghubungi server…</p></div></div>';
      app.innerHTML = h; return;
    }
    if (!M.nama) {
      h += '<h1>Siapa yang masuk?</h1><p class="sub">Pilih nama Anda, lalu masukkan PIN.</p><div class="nama-grid">';
      h += '<button class="admin" data-a="pilihNama" data-nama="' + esc(S.info.admin) + '"' + (S.info.siap[S.info.admin] ? '' : ' disabled') + '>' + esc(S.info.admin) + '<small>' + (S.info.siap[S.info.admin] ? 'Supervisor' : 'PIN awal belum diisi di Code.gs') + '</small></button>';
      S.info.spt.forEach(function (n) {
        var siap = S.info.siap[n];
        h += '<button data-a="pilihNama" data-nama="' + esc(n) + '"' + (siap ? '' : ' disabled') + '>' + esc(n) + (siap ? '' : '<small>belum ada PIN</small>') + '</button>';
      });
      h += '</div><p class="kaki">Nama belum muncul atau belum punya PIN? Minta supervisor menambahkannya.</p>';
    } else {
      h += '<h1>Halo, ' + esc(M.nama) + '</h1><p class="sub">Masukkan PIN Anda.</p><div class="pin-titik">';
      for (var i = 0; i < Math.max(4, M.pin.length); i++) h += '<i class="' + (i < M.pin.length ? 'terisi' : '') + '"></i>';
      h += '</div><div class="pin-pesan">' + esc(M.pesan) + '</div><div class="tuts">';
      [1, 2, 3, 4, 5, 6, 7, 8, 9].forEach(function (n) { h += '<button data-a="tuts" data-n="' + n + '">' + n + '</button>'; });
      h += '<button class="polos" data-a="gantiNama">Ganti nama</button><button data-a="tuts" data-n="0">0</button><button class="polos" data-a="tuts" data-n="x" aria-label="Hapus satu angka">Hapus</button></div>';
      h += '<div style="height:16px"></div><button class="tombol utama-btn penuh" data-a="masuk"' + (M.pin.length < 4 || M.sibuk ? ' disabled' : '') + '>' + (M.sibuk ? '<span class="putar kecil putih"></span> Memeriksa…' : 'Masuk') + '</button>';
    }
    app.innerHTML = h + '</div>';
  }

  function ambilInfo() {
    return api('info').then(function (res) { S.info = { admin: res.admin, spt: res.spt, siap: res.siap }; });
  }

  function keluar(pertahankanAntre) {
    S.token = ''; S.user = null; S.data = { trx: [], kunj: [] }; S.pernahMuat = false; M = null;
    S.filter = { periode: 'bulan', dari: '', sampai: '', spt: '', dec: '', brand: '' }; S.rw = { q: '', brand: '', kat: '', dari: '', sampai: '', batas: 40 }; S.tab = 'beranda';
    buang(LS.token); buang(LS.user); buang(LS.cache);
    if (!pertahankanAntre) { S.antre = []; simpanAntre(); }
    tutupLembar(); layarMasuk();
    if (!S.info) ambilInfo().then(layarMasuk).catch(function (e) { layarHubung(galatJaringan(e) ? 'Tidak bisa menghubungi server. Periksa sinyal atau URL.' : e.message); });
  }

  /* ==========================================================================
   * 4. KERANGKA: KEPALA, NAVIGASI, TOMBOL +
   * ======================================================================== */
  function judulTab() {
    if (S.tab === 'beranda') return ['Halo, ' + S.user.nama, tglPanjang(S.hariIni)];
    if (S.tab === 'riwayat') return ['Riwayat', admin() ? 'Semua transaksi tim' : 'Transaksi Anda'];
    if (S.tab === 'harian') return ['Laporan harian', 'Kunjungan toko dan pengunjung'];
    if (S.tab === 'leads') return ['Leads customer', admin() ? 'Database customer semua SPT' : 'Customer yang Anda catat'];
    if (S.tab === 'harga') return ['Cek harga', S.master && S.master.produk ? S.master.produk.length + ' produk, ' + (S.master.sumberHarga && S.master.sumberHarga.length ? 'pricelist terbaru' : 'Master Pricing') : 'Daftar harga'];
    return ['Akun', admin() ? 'Supervisor' : 'SPT'];
  }

  function htmlKepala() {
    var j = judulTab(), tunda = S.antre.length;
    return '<div><h1>' + esc(j[0]) + '</h1><div class="ket">' + esc(j[1]) + '</div></div>' +
      '<div class="aksi"><button class="bulat' + (S.tab === 'harga' ? ' aktif' : '') + '" data-a="tab" data-tab="harga" aria-label="Cek harga"' + (S.tab === 'harga' ? ' aria-current="page"' : '') + '>' + IK.harga + '</button>' +
      '<button class="bulat' + (S.tab === 'akun' ? ' aktif' : '') + '" data-a="tab" data-tab="akun" aria-label="Akun"' + (S.tab === 'akun' ? ' aria-current="page"' : '') + '>' + IK.akun + '</button>' +
      '<button class="bulat' + (S.sibuk || S.mengirim ? ' sibuk' : '') + '" data-a="segar" aria-label="Muat ulang data">' + IK.segar + (tunda ? '<span class="titik"></span>' : '') + '</button></div>';
  }
  function gambarKepala() { var k = document.getElementById('kepala'); if (k) k.innerHTML = htmlKepala(); }

  function htmlNav() {
    function tab(id, label) { return '<button class="tab' + (S.tab === id ? ' aktif' : '') + '" data-a="tab" data-tab="' + id + '"' + (S.tab === id ? ' aria-current="page"' : '') + '>' + IK[id] + '<span>' + label + '</span></button>'; }
    return '<nav class="nav" aria-label="Navigasi utama">' + tab('beranda', 'Beranda') + tab('riwayat', 'Riwayat') +
      '<button class="fab" data-a="tambah" aria-label="Tambah transaksi">' + IK.tambah + '</button>' + tab('harian', 'Harian') + tab('leads', 'Leads') + '</nav>';
  }

  function htmlPita() {
    var h = '';
    if (S.demo) h += '<div class="pita demo">Mode contoh. Semua data di sini fiktif dan tidak tersimpan.</div>';
    var tunggu = antreMenunggu().length, gagal = S.antre.length - tunggu;
    if (tunggu) h += '<div class="pita tunda">' + tunggu + ' data menunggu sinyal untuk dikirim.<button data-a="kirimAntre">Kirim sekarang</button></div>';
    if (gagal) h += '<div class="pita tunda">' + gagal + ' data ditolak server.<button data-a="tab" data-tab="akun">Lihat</button></div>';
    return h;
  }

  function gambar(animasi) {
    if (!S.user) return;
    var isi = S.tab === 'beranda' ? htmlBeranda() : S.tab === 'riwayat' ? htmlRiwayat() : S.tab === 'harian' ? htmlHarian() : S.tab === 'leads' ? htmlLeads() : S.tab === 'harga' ? htmlHarga() : htmlAkun();
    var gulir = window.scrollY;
    app.classList.toggle('lebar', S.tab === 'beranda');
    app.innerHTML = '<header class="kepala" id="kepala">' + htmlKepala() + '</header><main class="isi' + (animasi ? ' masuk-halus' : '') + '" id="isi">' + htmlPita() + isi + '</main>' + htmlNav();
    if (!animasi) window.scrollTo(0, gulir);
  }

  /* ---------- lembar (panel dari bawah) ---------- */
  function bukaLembar(html, opsi) {
    opsi = opsi || {};
    akarLembar.innerHTML = '<div class="tirai"' + (opsi.kunci ? '' : ' data-a="tutupTirai"') + '><div class="lembar' + (opsi.penuh ? ' penuh' : '') + '" role="dialog" aria-modal="true">' + html + '</div></div>';
    document.body.style.overflow = 'hidden';
  }
  function tutupLembar() { akarLembar.innerHTML = ''; document.body.style.overflow = ''; F = null; H = null; L = null; }
  function kepalaLembar(judul, teksTutup) { return '<div class="lk"><h2>' + esc(judul) + '</h2><button data-a="tutup">' + (teksTutup || 'Tutup') + '</button></div>'; }

  /* ==========================================================================
   * 5. BERANDA
   * ======================================================================== */
  function rentang() {
    var f = S.filter, h = S.hariIni, a, z = h, pa, pz, banding;
    if (f.periode === 'hari') { a = h; pa = pz = geser(h, -1); banding = 'kemarin'; }
    else if (f.periode === 'minggu') { var d = (tgl(h).getUTCDay() + 6) % 7; a = geser(h, -d); pa = geser(a, -7); pz = geser(h, -7); banding = 'minggu lalu'; }
    else if (f.periode === 'kustom' && f.dari && f.sampai && f.dari <= f.sampai) { a = f.dari; z = f.sampai; var n = selisih(a, z) + 1; pz = geser(a, -1); pa = geser(a, -n); banding = n + ' hari sebelumnya'; }
    else {
      var ym = h.slice(0, 7), lalu = geserBulan(ym, -1), hari = Math.min(Number(h.slice(8)), hariDalamBulan(lalu));
      a = ym + '-01'; pa = lalu + '-01'; pz = lalu + '-' + pad2(hari); banding = 'bulan lalu s.d. tanggal ' + hari;
    }
    return { a: a, z: z, pa: pa, pz: pz, banding: banding };
  }
  function lolosTrx(t) {
    var f = S.filter;
    return (!f.spt || sm(t.spt, f.spt)) && (!f.dec || sm(t.dec, f.dec)) && (!f.brand || sm(t.brand || 'Tanpa brand', f.brand));
  }
  function trxDi(a, z) { return semuaTrx().filter(function (t) { return t.tgl >= a && t.tgl <= z && lolosTrx(t); }); }
  function kunjDi(a, z) {
    var f = S.filter;
    return S.data.kunj.filter(function (k) { return k.tgl >= a && k.tgl <= z && (!f.spt || sm(k.spt, f.spt)) && (!f.dec || sm(k.toko, f.dec)); });
  }
  function ringkas(tr, kj) {
    var o = { nilai: 0, real: 0, n: tr.length, qty: 0, peng: 0 };
    tr.forEach(function (t) { o.nilai += t.nilai; o.qty += t.qty; o.real += t.real || 0; });
    (kj || []).forEach(function (k) { o.peng += k.peng || 0; });
    return o;
  }
  function kelompok(tr, kunci) {
    var m = {}, urut = [];
    tr.forEach(function (t) {
      var k = kunci(t); if (!m[k]) { m[k] = { k: k, nilai: 0, real: 0, n: 0, qty: 0 }; urut.push(m[k]); }
      m[k].nilai += t.nilai; m[k].real += t.real || 0; m[k].n += 1; m[k].qty += t.qty;
    });
    return urut.sort(function (a, b) { return b.nilai - a.nilai; });
  }
  function persen(kini, lalu) { return lalu ? (kini - lalu) / lalu * 100 : null; }
  function htmlDelta(kini, lalu, kelas) {
    if (!lalu && !kini) return '<span class="' + (kelas || 'd') + ' datar">Belum ada pembanding</span>';
    if (!lalu) return '<span class="' + (kelas || 'd') + ' naik">Baru ada periode ini</span>';
    var p = (kini - lalu) / lalu * 100, arah = p > 0.5 ? 'naik' : p < -0.5 ? 'turun' : 'datar';
    return '<span class="' + (kelas || 'd') + ' ' + arah + '">' + (arah === 'naik' ? '▲ ' : arah === 'turun' ? '▼ ' : '') + koma1(Math.abs(p)) + '%</span>';
  }
  /** Selisih dua persentase, dalam poin. */
  function htmlDeltaPoin(a, b) {
    if (a === null || b === null) return '<span class="d datar">Belum ada pembanding</span>';
    var d = a - b, arah = d > 0.05 ? 'naik' : d < -0.05 ? 'turun' : 'datar';
    return '<span class="d ' + arah + '">' + (arah === 'naik' ? '▲ ' : arah === 'turun' ? '▼ ' : '') + koma1(Math.abs(d)) + ' poin</span>';
  }
  function bagi(a, b) { return b ? a / b : null; }

  function pilihanFilter() {
    var m = S.master || { spt: [], toko: [], brand: [] };
    function pilih(id, kosong, daftar, nilai) {
      return '<select class="masukan" data-i="filter" data-f="' + id + '" aria-label="' + kosong + '">' +
        '<option value="">' + kosong + '</option>' + daftar.map(function (x) { return '<option' + (sm(x, nilai) ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join('') + '</select>';
    }
    var kol = [];
    if (admin()) kol.push(pilih('spt', 'Semua SPT', m.spt, S.filter.spt));
    kol.push(pilih('dec', 'Semua DEC', m.toko, S.filter.dec));
    kol.push(pilih('brand', 'Semua brand', m.brand.concat(['Tanpa brand']), S.filter.brand));
    return '<div class="saring" style="grid-template-columns:repeat(' + kol.length + ',minmax(0,1fr))">' + kol.join('') + '</div>';
  }

  /* ---------- target bulanan (sheet Daftar Pilihan kolom H:K) ---------- */
  function targetBulan(ym, spt) {
    var cocok = (S.target || []).filter(function (x) { return x.b === ym; });
    if (spt) { var s = cocok.filter(function (x) { return sm(x.spt, spt); })[0]; return s ? s.gmv : 0; }
    var tim = cocok.filter(function (x) { return !x.spt; })[0];
    if (tim && tim.gmv) return tim.gmv;
    return cocok.reduce(function (a, x) { return a + (x.spt ? x.gmv : 0); }, 0);
  }
  /** Target yang berlaku untuk tampilan sekarang. Target tidak dipecah per DEC/brand, jadi 0 bila filter itu aktif. */
  function targetAktif(ym) {
    if (S.filter.dec || S.filter.brand) return 0;
    if (!admin()) return targetBulan(ym, S.user.nama);
    return targetBulan(ym, S.filter.spt || '');
  }
  /** Capaian bulan berjalan terhadap target: nilai s.d. hari ini, proyeksi run-rate, kebutuhan per hari. */
  function statusTarget() {
    var ym = S.hariIni.slice(0, 7), tgt = targetAktif(ym);
    if (!tgt) return null;
    var mtd = trxDi(ym + '-01', S.hariIni).reduce(function (a, t) { return a + t.nilai; }, 0);
    var hariKe = Number(S.hariIni.slice(8)), nHari = hariDalamBulan(ym), sisaHari = nHari - hariKe;
    var proy = mtd / hariKe * nHari, kurang = Math.max(0, tgt - mtd);
    var lv = mtd >= tgt || proy >= tgt ? 'baik' : proy >= tgt * 0.85 ? 'awas' : 'risiko';
    return { ym: ym, tgt: tgt, mtd: mtd, hariKe: hariKe, nHari: nHari, sisaHari: sisaHari, proy: proy, kurang: kurang,
      perHari: sisaHari > 0 ? kurang / sisaHari : kurang, ideal: hariKe / nHari, lv: lv };
  }

  /* ---------- leads customer pada periode ---------- */
  function leadsDi(a, z) {
    var f = S.filter, d = (S.leads && S.leads.daftar) || [];
    return d.filter(function (l) {
      return l.tgl >= a && l.tgl <= z && l.baru !== false && !l.tunda && (!f.spt || sm(l.spt, f.spt)) && (!f.dec || sm(l.toko, f.dec));
    });
  }
  function jumlahBeli(ld) { return ld.filter(function (l) { return l.status === 'Beli'; }).length; }

  var LV = {
    risiko: { label: 'Perlu tindakan', ik: 'awas' },
    awas: { label: 'Perhatikan', ik: 'awas' },
    baik: { label: 'Bagus', ik: 'ok' },
    info: { label: 'Info', ik: 'banding' }
  };

  function htmlBeranda() {
    var f = S.filter, r = rentang();
    var h = '<div class="db-kontrol db-penuh"><div class="segmen" role="tablist">' + [['hari', 'Hari ini'], ['minggu', 'Minggu ini'], ['bulan', 'Bulan ini'], ['kustom', 'Custom']].map(function (p) {
      return '<button data-a="periode" data-p="' + p[0] + '" class="' + (f.periode === p[0] ? 'aktif' : '') + '">' + p[1] + '</button>';
    }).join('') + '</div>';
    if (f.periode === 'kustom') {
      h += '<div class="dua"><div class="medan"><label for="fdari">Dari</label><input class="masukan" id="fdari" type="date" data-i="filterTgl" data-f="dari" value="' + esc(f.dari) + '" max="' + S.hariIni + '"></div>' +
        '<div class="medan"><label for="fsampai">Sampai</label><input class="masukan" id="fsampai" type="date" data-i="filterTgl" data-f="sampai" value="' + esc(f.sampai) + '" max="' + S.hariIni + '"></div></div>';
    }
    h += pilihanFilter();
    if (f.spt || f.dec || f.brand) h += '<button class="db-reset" data-a="dbReset">Hapus filter: ' + esc([f.spt, f.dec, f.brand].filter(Boolean).join(' · ')) + ' ✕</button>';
    h += '</div>';

    if (!S.pernahMuat) return '<div class="dasbor">' + h + '<div class="kartu kosong db-penuh"><div class="putar" style="margin:0 auto 12px"></div>Mengambil data dari spreadsheet…</div></div>';
    if (!semuaTrx().length) return '<div class="dasbor">' + h + '<div class="kartu kosong db-penuh">' + IK.kotak + '<b>Belum ada transaksi</b>Catat penjualan pertama dengan tombol + di bawah.</div></div>';

    var tr = trxDi(r.a, r.z), trL = trxDi(r.pa, r.pz);
    var C = {
      r: r, tr: tr, trL: trL, kini: ringkas(tr, kunjDi(r.a, r.z)), lalu: ringkas(trL, kunjDi(r.pa, r.pz)),
      ld: leadsDi(r.a, r.z), ldL: leadsDi(r.pa, r.pz), st: statusTarget(),
      label: f.periode === 'hari' ? 'hari ini' : f.periode === 'minggu' ? 'minggu ini' : f.periode === 'bulan' ? labelYm(S.hariIni.slice(0, 7)) : tglPendek(r.a) + ' – ' + tglPendek(r.z)
    };
    var htTarget = kartuTarget(C); C.adaTarget = !!htTarget;
    h += kartuHero(C) + htTarget + kartuKpi(C) + kartuSorotan(C) + kartuTren(r) + kartuBandingBulan(C) +
      (admin() && !f.spt ? kartuPapanSpt(C) : kartuPosisi(C)) + kartuToko(C) + kartuFunnel(C) + kartuMix(C) + kartuBulanan();
    return '<div class="dasbor">' + h + '</div>';
  }
  function kosongKecil() { return '<p class="ket" style="padding:6px 0 2px">Tidak ada transaksi pada periode dan filter ini.</p>'; }

  /* ---------- 1. panel utama: GMV, NMV, pembanding ---------- */
  function kartuHero(C) {
    var k = C.kini, l = C.lalu, p = persen(k.nilai, l.nilai);
    var siapa = admin() ? (S.filter.spt ? esc(S.filter.spt) : 'Tim') : 'Kamu';
    return '<section class="utama db-penuh"><div class="hero-atas"><div class="label">GMV ' + esc(C.label) + ' · ' + siapa + '</div>' +
      '<span class="banding">' + (p === null ? (k.nilai ? 'Belum ada pembanding' : 'Belum ada transaksi') : (p >= 0 ? IK.naik + 'Naik ' : IK.turun + 'Turun ') + koma1(Math.abs(p)) + '% vs ' + esc(C.r.banding)) + '</span></div>' +
      '<div class="angka">' + rp(k.nilai) + '</div>' +
      '<div class="hero-sub">' +
        '<div><span>NMV</span><b>' + rpRingkas(k.real) + '</b><small>' + (k.nilai ? Math.round(k.real / k.nilai * 100) + '% dari GMV' : '–') + '</small></div>' +
        '<div><span>Periode lalu</span><b>' + rpRingkas(l.nilai) + '</b><small>' + (l.nilai || k.nilai ? (k.nilai >= l.nilai ? '+' : '−') + rpRingkas(Math.abs(k.nilai - l.nilai)).slice(3) : '–') + '</small></div>' +
        '<div><span>Transaksi</span><b>' + k.n + '</b><small>' + titik(k.qty) + ' unit</small></div>' +
      '</div>' + percik(C.r) + '</section>';
  }

  /* ---------- 2. target bulan berjalan ---------- */
  function kartuTarget(C) {
    var st = C.st, ym = S.hariIni.slice(0, 7);
    if (!st) {
      if (!admin() || S.filter.dec || S.filter.brand) return '';
      return '<section class="kartu db-target kosong-target"><div class="db-ik info">' + IK.kalender + '</div><div><b>Target ' + esc(labelYm(ym)) + ' belum diisi</b>' +
        '<span>Isi di sheet Daily Report, tab Daftar Pilihan kolom H–K (bulan, TIM atau nama SPT, target GMV). Tekan muat ulang setelahnya.</span></div></section>';
    }
    var pct = st.mtd / st.tgt * 100, lebar = Math.min(100, pct), idl = st.ideal * 100;
    var judul = st.lv === 'baik' ? 'Di jalur target' : st.lv === 'awas' ? 'Perlu dorongan' : 'Tertinggal dari target';
    return '<section class="kartu db-target"><div class="judul-baris"><h2>Target ' + esc(labelYm(ym)) + (admin() && S.filter.spt ? ' · ' + esc(S.filter.spt) : '') + '</h2>' +
      '<span class="status ' + st.lv + '">' + IK[LV[st.lv].ik] + judul + '</span></div>' +
      '<div class="tg-angka"><b>' + Math.round(pct) + '%</b><span>' + rpRingkas(st.mtd) + ' dari ' + rpRingkas(st.tgt) + '</span></div>' +
      '<div class="tg-rel" data-tip="' + esc('Capaian ' + Math.round(pct) + '%|' + rp(st.mtd) + ' dari ' + rp(st.tgt) + '|Posisi ideal hari ke-' + st.hariKe + ': ' + Math.round(idl) + '%') + '">' +
        '<i class="' + st.lv + '" style="width:' + lebar.toFixed(1) + '%"></i><em style="left:' + idl.toFixed(1) + '%"></em></div>' +
      '<div class="tg-skala"><span>0</span><span>Ideal hari ini ' + Math.round(idl) + '%</span><span>100%</span></div>' +
      '<div class="tg-grid"><div><span>Proyeksi akhir bulan</span><b>' + rpRingkas(st.proy) + '</b><small>' + Math.round(st.proy / st.tgt * 100) + '% dari target</small></div>' +
      '<div><span>' + (st.kurang ? 'Kekurangan' : 'Target tercapai') + '</span><b>' + (st.kurang ? rpRingkas(st.kurang) : '✓') + '</b><small>' + (st.kurang ? (st.sisaHari ? 'Rp ' + rpRingkas(st.perHari).slice(3) + ' per hari, ' + st.sisaHari + ' hari lagi' : 'hari terakhir bulan ini') : 'lebih ' + rpRingkas(st.mtd - st.tgt)) + '</small></div></div></section>';
  }

  /* ---------- 3. angka kunci ---------- */
  function kartuKpi(C) {
    var k = C.kini, l = C.lalu, aov = bagi(k.nilai, k.n), aovL = bagi(l.nilai, l.n);
    var b = jumlahBeli(C.ld), bL = jumlahBeli(C.ldL), konv = C.ld.length ? b / C.ld.length * 100 : null, konvL = C.ldL.length ? bL / C.ldL.length * 100 : null;
    var mulai = S.leads && S.leads.mulai, ldBelum = mulai && C.r.pa < mulai, ketMulai = '<span class="d datar">Dicatat sejak ' + (mulai ? tglPendek(mulai) : '') + '</span>';
    var kunjKonv = k.peng ? k.n / k.peng * 100 : null, kunjKonvL = l.peng ? l.n / l.peng * 100 : null;
    function ubin(warna, ik, n, label, delta) { return '<div class="ubin ' + warna + '"><div class="ub-ik">' + ik + '</div><div class="n">' + n + '</div><div class="l">' + label + '</div>' + delta + '</div>'; }
    return '<div class="kpi' + (C.adaTarget ? ' samping' : ' db-penuh') + '">' +
      ubin('w1', IK.struk, aov === null ? '–' : rpRingkas(aov), 'Rata-rata / transaksi', aov === null ? '<span class="d datar">Belum ada transaksi</span>' : htmlDelta(aov, aovL || 0)) +
      ubin('w2', IK.kotak, titik(k.qty), 'Unit terjual', htmlDelta(k.qty, l.qty)) +
      ubin('w3', IK.orang, titik(k.peng), 'Pengunjung DEC', htmlDelta(k.peng, l.peng)) +
      ubin('w4', IK.toko, kunjKonv === null ? '–' : koma1(kunjKonv) + '%', 'Konversi pengunjung', kunjKonv === null ? '<span class="d datar">Isi pengunjung di laporan harian</span>' : htmlDeltaPoin(kunjKonv, kunjKonvL)) +
      ubin('w5', IK.leads, titik(C.ld.length), 'Leads baru', ldBelum ? ketMulai : htmlDelta(C.ld.length, C.ldL.length)) +
      ubin('w6', IK.ok, konv === null ? '–' : koma1(konv) + '%', 'Leads → beli (' + b + ')', konv === null ? '<span class="d datar">Belum ada leads</span>' : ldBelum ? ketMulai : htmlDeltaPoin(konv, konvL)) +
      '</div>';
  }

  /* ---------- 4. sorotan otomatis ---------- */
  function kartuSorotan(C) {
    var li = [], k = C.kini, l = C.lalu, f = S.filter;
    function tambah(lv, judul, isi, bobot) { li.push({ lv: lv, judul: judul, isi: isi, bobot: bobot || 0 }); }

    var st = C.st;
    if (st) {
      if (st.lv === 'baik') tambah('baik', st.mtd >= st.tgt ? 'Target bulan ini sudah tercapai' : 'Proyeksi melampaui target', 'Capaian ' + Math.round(st.mtd / st.tgt * 100) + '% di hari ke-' + st.hariKe + '. Proyeksi akhir bulan ' + rpRingkas(st.proy) + '.', 5);
      else tambah(st.lv, 'Proyeksi ' + Math.round(st.proy / st.tgt * 100) + '% dari target', 'Kurang ' + rpRingkas(st.kurang) + '. Perlu rata-rata ' + rpRingkas(st.perHari) + ' per hari selama ' + st.sisaHari + ' hari tersisa' + (st.mtd ? ', dibanding laju sekarang ' + rpRingkas(st.mtd / st.hariKe) + ' per hari.' : '.'), 9);
    }

    // penggerak naik/turunnya GMV: jumlah transaksi vs nilai rata-rata
    if (l.nilai && k.n && l.n) {
      var pG = persen(k.nilai, l.nilai), pN = persen(k.n, l.n), pA = persen(k.nilai / k.n, l.nilai / l.n);
      var penggerak = Math.abs(pN) >= Math.abs(pA) ? 'jumlah transaksi (' + l.n + ' → ' + k.n + ')' : 'nilai rata-rata per transaksi (' + rpRingkas(l.nilai / l.n) + ' → ' + rpRingkas(k.nilai / k.n) + ')';
      tambah(pG >= 0 ? 'baik' : pG < -15 ? 'risiko' : 'awas', 'GMV ' + (pG >= 0 ? 'naik ' : 'turun ') + koma1(Math.abs(pG)) + '% vs ' + C.r.banding, 'Penggerak utamanya ' + penggerak + '.', pG < -15 ? 8 : 4);
    } else if (!k.n && l.n) tambah('risiko', 'Belum ada transaksi ' + C.label, 'Periode pembanding ada ' + l.n + ' transaksi senilai ' + rpRingkas(l.nilai) + '.', 8);

    // SPT: kenaikan & penurunan terbesar (supervisor, tanpa filter SPT)
    if (admin() && !f.spt && C.trL.length) {
      var peta = {};
      C.tr.forEach(function (t) { var o = peta[t.spt] || (peta[t.spt] = { a: 0, b: 0 }); o.a += t.nilai; });
      C.trL.forEach(function (t) { var o = peta[t.spt] || (peta[t.spt] = { a: 0, b: 0 }); o.b += t.nilai; });
      var ds = Object.keys(peta).map(function (s) { return { s: s, d: peta[s].a - peta[s].b, a: peta[s].a, b: peta[s].b }; }).sort(function (x, y) { return y.d - x.d; });
      if (ds.length && ds[0].d > 0) tambah('baik', ds[0].s + ' tumbuh paling besar', 'Naik ' + rpRingkas(ds[0].d) + ' (' + rpRingkas(ds[0].b) + ' → ' + rpRingkas(ds[0].a) + ').', 3);
      var bawah = ds[ds.length - 1];
      if (bawah && bawah.d < 0) tambah(bawah.a === 0 ? 'risiko' : 'awas', bawah.s + ' turun paling dalam', 'Turun ' + rpRingkas(-bawah.d) + (bawah.b ? ' (' + Math.round(-bawah.d / bawah.b * 100) + '%)' : '') + ' vs ' + C.r.banding + '. Cek jadwal, stok display, dan follow-up leads-nya.', 7);
    }

    // DEC yang berhenti bertransaksi
    if (!f.dec && C.trL.length) {
      var kiniDec = {}; C.tr.forEach(function (t) { kiniDec[t.dec] = 1; });
      var hilang = unik(C.trL.map(function (t) { return t.dec; })).filter(function (d) { return d && !kiniDec[d]; });
      if (hilang.length) tambah('awas', hilang.length + ' DEC tanpa transaksi periode ini', hilang.slice(0, 5).join(', ') + (hilang.length > 5 ? ', …' : '') + '. Di periode pembanding DEC ini masih ada penjualan.', 6);
    }

    // pergeseran porsi brand
    if (!f.brand && k.nilai && l.nilai) {
      var pb = kelompok(C.tr, function (t) { return t.brand || 'Tanpa brand'; }), pbL = kelompok(C.trL, function (t) { return t.brand || 'Tanpa brand'; });
      var geserMaks = null;
      pb.concat(pbL).forEach(function (x) {
        var a = (pb.filter(function (y) { return y.k === x.k; })[0] || { nilai: 0 }).nilai / k.nilai * 100, b = (pbL.filter(function (y) { return y.k === x.k; })[0] || { nilai: 0 }).nilai / l.nilai * 100;
        if (!geserMaks || Math.abs(a - b) > Math.abs(geserMaks.d)) geserMaks = { k: x.k, d: a - b, a: a };
      });
      if (geserMaks && Math.abs(geserMaks.d) >= 5) tambah('info', 'Porsi ' + geserMaks.k + ' ' + (geserMaks.d > 0 ? 'naik ' : 'turun ') + koma1(Math.abs(geserMaks.d)) + ' poin', 'Sekarang ' + Math.round(geserMaks.a) + '% dari GMV ' + C.label + '.', 2);
    }

    // leads → closing
    if (C.ld.length >= 5) {
      var bl = jumlahBeli(C.ld), kv = bl / C.ld.length * 100;
      tambah(kv >= 25 ? 'baik' : kv >= 10 ? 'info' : 'awas', koma1(kv) + '% leads berakhir beli', bl + ' dari ' + C.ld.length + ' leads ' + C.label + '. ' + (C.ld.length - bl) + ' customer belum beli bisa di-follow-up lewat tab Leads.', kv < 10 ? 5 : 2);
    }
    if (admin() && !f.spt && S.master && C.r.a >= ((S.leads && S.leads.mulai) || '9999')) {
      var aktif = unik(kunjDi(C.r.a, C.r.z).filter(function (x) { return x.peng > 0; }).map(function (x) { return x.spt; }));
      var nolLeads = aktif.filter(function (s) { return !C.ld.some(function (x) { return sm(x.spt, s); }); });
      if (nolLeads.length) tambah('awas', 'Belum mencatat leads: ' + nolLeads.join(', '), 'Ada pengunjung di laporan harian, tapi belum ada data customer yang masuk.', 6);
    }

    // realisasi order lama
    var batasLama = geser(S.hariIni, -30), awalLama = geser(S.hariIni, -150);
    var lama = semuaTrx().filter(function (t) { return t.tgl <= batasLama && t.tgl >= awalLama && lolosTrx(t); });
    var belumReal = lama.filter(function (t) { return !t.real; });
    if (lama.length && belumReal.length) {
      var nb = belumReal.reduce(function (a, t) { return a + t.nilai; }, 0);
      tambah(belumReal.length / lama.length > 0.5 ? 'awas' : 'info', belumReal.length + ' order > 30 hari belum ada realisasi', rpRingkas(nb) + ' GMV (order 30–150 hari lalu) belum tercatat NMV-nya. Isi kolom realisasi di sheet Invoice agar NMV akurat.', 4);
    }

    // hari paling produktif (8 minggu)
    var hr = [0, 0, 0, 0, 0, 0, 0], totHr = 0;
    trxDi(geser(S.hariIni, -55), S.hariIni).forEach(function (t) { hr[tgl(t.tgl).getUTCDay()] += t.nilai; totHr += t.nilai; });
    if (totHr) {
      var iMaks = hr.indexOf(Math.max.apply(null, hr));
      tambah('info', HARI[iMaks] + ' paling produktif', Math.round(hr[iMaks] / totHr * 100) + '% GMV 8 minggu terakhir terjadi di hari ' + HARI[iMaks] + ' (rata-rata seharusnya 14%). ' + (admin() ? 'Pastikan jadwal SPT penuh di hari itu.' : 'Usahakan selalu masuk dan siap follow-up di hari itu.'), 1);
    }

    var urut = { risiko: 0, awas: 1, baik: 2, info: 3 };
    li.sort(function (a, b) { return urut[a.lv] - urut[b.lv] || b.bobot - a.bobot; });
    if (!li.length) return '';
    return '<section class="kartu db-penuh"><div class="judul-baris"><h2>Sorotan</h2><span class="ket">dibaca otomatis dari data</span></div><ul class="sorot">' +
      li.slice(0, 6).map(function (x) {
        return '<li class="' + x.lv + '"><div class="db-ik ' + x.lv + '">' + IK[LV[x.lv].ik] + '</div><div><span class="lv">' + LV[x.lv].label + '</span><b>' + esc(x.judul) + '</b><p>' + esc(x.isi) + '</p></div></li>';
      }).join('') + '</ul></section>';
  }

  /* ---------- deret waktu ---------- */
  /** Deret GMV/NMV per hari untuk rentang a..z. */
  function deretHarian(a, z) {
    var peta = {}, out = [];
    trxDi(a, z).forEach(function (t) { var o = peta[t.tgl] || (peta[t.tgl] = { v: 0, r: 0, n: 0 }); o.v += t.nilai; o.r += t.real || 0; o.n += 1; });
    for (var d = a; d <= z; d = geser(d, 1)) out.push({ k: d, v: peta[d] ? peta[d].v : 0, r: peta[d] ? peta[d].r : 0, n: peta[d] ? peta[d].n : 0 });
    return out;
  }
  function deretBulanan(jumlah) {
    var ym = S.hariIni.slice(0, 7), peta = {}, out = [];
    semuaTrx().forEach(function (t) { if (!lolosTrx(t)) return; var k = t.tgl.slice(0, 7), o = peta[k] || (peta[k] = { v: 0, r: 0, n: 0, q: 0 }); o.v += t.nilai; o.r += t.real || 0; o.n += 1; o.q += t.qty; });
    for (var i = jumlah - 1; i >= 0; i--) { var k = geserBulan(ym, -i), o = peta[k] || { v: 0, r: 0, n: 0, q: 0 }; out.push({ k: k, v: o.v, r: o.r, n: o.n, q: o.q }); }
    while (out.length > 3 && !out[0].v) out.shift();
    return out;
  }

  /** Garis kecil di panel utama: bentuk penjualan harian pada periode. */
  function percik(r) {
    var a = r.a, z = r.z;
    if (selisih(a, z) < 6) a = geser(z, -13);
    var d = deretHarian(a, z), maks = Math.max.apply(null, d.map(function (x) { return x.v; }));
    if (!maks) return '<div style="height:18px"></div>';
    var W = 320, T = 52, n = d.length, pts = d.map(function (x, i) { return [(i / (n - 1)) * W, T - 6 - (x.v / maks) * (T - 14)]; });
    var jalur = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join(' ');
    return '<svg class="percik" viewBox="0 0 ' + W + ' ' + T + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<path d="' + jalur + ' L' + W + ' ' + T + ' L0 ' + T + ' Z" fill="rgba(255,255,255,.16)"/><path d="' + jalur + '" fill="none" stroke="rgba(255,255,255,.9)" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  }

  /* ---------- 5. tren GMV & NMV ---------- */
  /** Lebar kanvas grafik: di layar lebar kartu lebih besar, jadi kanvas dilebarkan agar huruf sumbu tidak ikut membesar. */
  function lebarGrafik() { return window.innerWidth >= 900 ? 460 : 320; }
  function kartuTren(r) {
    var bulanan = S.tren === 'bulanan', d, ket;
    if (bulanan) { d = deretBulanan(12); ket = d.length + ' bulan terakhir'; }
    else {
      var a = r.a, z = r.z;
      if (selisih(a, z) < 6) { a = geser(z, -13); ket = '14 hari terakhir'; }
      else if (selisih(a, z) > 61) { a = geser(z, -61); ket = '62 hari terakhir dari rentang'; }
      else ket = tglPendek(a) + ' – ' + tglPendek(z);
      d = deretHarian(a, z);
    }
    var tG = d.reduce(function (s, x) { return s + x.v; }, 0), tR = d.reduce(function (s, x) { return s + x.r; }, 0);
    return '<section class="kartu"><div class="judul-baris"><h2>Tren GMV &amp; NMV</h2><div class="segmen kecil" style="width:150px">' +
      '<button data-a="tren" data-t="harian" class="' + (bulanan ? '' : 'aktif') + '">Harian</button><button data-a="tren" data-t="bulanan" class="' + (bulanan ? 'aktif' : '') + '">Bulanan</button></div></div>' +
      '<div class="legenda"><span><i class="kotak gmv"></i>GMV ' + rpRingkas(tG) + '</span><span><i class="kotak nmv"></i>NMV ' + rpRingkas(tR) + (tG ? ' (' + Math.round(tR / tG * 100) + '%)' : '') + '</span></div>' +
      grafikBatang(d, bulanan) + '<div class="ket" style="margin-top:6px">' + esc(ket) + '. Sentuh batang untuk melihat angkanya.</div></section>';
  }

  function grafikBatang(d, bulanan) {
    var W = lebarGrafik(), T = 156, kiri = 4, atas = 14, bawah = 20, n = d.length;
    var maks = Math.max.apply(null, d.map(function (x) { return x.v; })) || 1;
    var lebar = (W - kiri * 2) / n, tb = Math.max(2, Math.min(bulanan ? 22 : 16, lebar - 2)), tinggi = T - atas - bawah;
    function batang(cx, w, nilai, kelas) {
      var bh = nilai ? Math.max(3, nilai / maks * tinggi) : 0;
      if (!bh) return '';
      var y = T - bawah - bh, rr = Math.min(4, w / 2), x0 = cx - w / 2, x1 = cx + w / 2;
      return '<path class="' + kelas + '" pointer-events="none" d="M' + x0.toFixed(1) + ' ' + (T - bawah) + ' V' + (y + rr).toFixed(1) + ' Q' + x0.toFixed(1) + ' ' + y.toFixed(1) + ' ' + (x0 + rr).toFixed(1) + ' ' + y.toFixed(1) +
        ' H' + (x1 - rr).toFixed(1) + ' Q' + x1.toFixed(1) + ' ' + y.toFixed(1) + ' ' + x1.toFixed(1) + ' ' + (y + rr).toFixed(1) + ' V' + (T - bawah) + ' Z"/>';
    }
    var h = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + T + '" role="img" aria-label="Grafik batang GMV dan NMV ' + (bulanan ? 'per bulan' : 'per hari') + '">';
    h += '<line class="sumbu" x1="0" x2="' + W + '" y1="' + atas + '" y2="' + atas + '" stroke-dasharray="2 4"/><line class="sumbu" x1="0" x2="' + W + '" y1="' + (T - bawah) + '" y2="' + (T - bawah) + '"/>';
    h += '<text x="0" y="' + (atas - 4) + '">' + rpRingkas(maks) + '</text>';
    var langkah = Math.ceil(n / 6);
    d.forEach(function (x, i) {
      var cx = kiri + lebar * i + lebar / 2, judul = bulanan ? labelYm(x.k) : tglLabel(x.k);
      var tip = judul + '|GMV ' + rp(x.v) + '|NMV ' + rp(x.r) + (x.v ? ' (' + Math.round(x.r / x.v * 100) + '%)' : '') + '|' + x.n + ' transaksi';
      h += '<rect class="kena" data-tip="' + esc(tip) + '" x="' + (cx - lebar / 2).toFixed(1) + '" y="0" width="' + lebar.toFixed(1) + '" height="' + (T - bawah) + '"/>';
      h += batang(cx, tb, x.v, 'batang') + batang(cx, Math.max(2, tb * 0.46), Math.min(x.r, x.v), 'batang nmv');
      if (i % langkah === 0 || i === n - 1) {
        var lab = bulanan ? BLN[Number(x.k.slice(5, 7)) - 1] : String(Number(x.k.slice(8)));
        if (i === n - 1 && (n - 1) % langkah !== 0 && (n - 1) % langkah < langkah / 2) return;
        h += '<text x="' + cx.toFixed(1) + '" y="' + (T - 5) + '" text-anchor="middle">' + lab + '</text>';
      }
    });
    return h + '</svg>';
  }

  /* ---------- 6. akumulasi bulan ini vs bulan lalu (+ jalur target) ---------- */
  function kartuBandingBulan(C) {
    var ym = S.hariIni.slice(0, 7), lalu = geserBulan(ym, -1), hariIni = Number(S.hariIni.slice(8));
    var nIni = hariDalamBulan(ym), nH = Math.max(nIni, hariDalamBulan(lalu));
    function kumulatif(b, sampai) {
      var per = {}, out = [], jml = 0;
      semuaTrx().forEach(function (t) { if (t.tgl.slice(0, 7) === b && lolosTrx(t)) per[Number(t.tgl.slice(8))] = (per[Number(t.tgl.slice(8))] || 0) + t.nilai; });
      for (var i = 1; i <= sampai; i++) { jml += per[i] || 0; out.push(jml); }
      return out;
    }
    var A = kumulatif(ym, hariIni), B = kumulatif(lalu, hariDalamBulan(lalu));
    var akhirA = A[A.length - 1] || 0, akhirB = B[B.length - 1] || 0, samaTgl = B[Math.min(hariIni, B.length) - 1] || 0;
    var tgt = C.st ? C.st.tgt : 0, proy = C.st ? C.st.proy : 0;
    var maks = Math.max(akhirA, akhirB, tgt) || 1;
    var W = lebarGrafik(), T = 164, atas = 16, bawah = 20, kanan = 6;
    function x(i) { return (i - 1) / (nH - 1) * (W - kanan); }
    function y(v) { return T - bawah - v / maks * (T - atas - bawah); }
    function jalur(arr) { return arr.map(function (v, i) { return (i ? 'L' : 'M') + x(i + 1).toFixed(1) + ' ' + y(v).toFixed(1); }).join(' '); }
    var h = '<svg class="grafik" viewBox="0 0 ' + W + ' ' + T + '" role="img" aria-label="Grafik akumulasi GMV bulan ini dibanding bulan lalu">';
    h += '<line class="sumbu" x1="0" x2="' + W + '" y1="' + atas + '" y2="' + atas + '" stroke-dasharray="2 4"/><line class="sumbu" x1="0" x2="' + W + '" y1="' + (T - bawah) + '" y2="' + (T - bawah) + '"/><text x="0" y="' + (atas - 4) + '">' + rpRingkas(maks) + '</text>';
    if (tgt) h += '<path d="M' + x(1).toFixed(1) + ' ' + y(tgt / nIni).toFixed(1) + ' L' + x(nIni).toFixed(1) + ' ' + y(tgt).toFixed(1) + '" fill="none" stroke="var(--peringatan)" stroke-width="1.5" stroke-dasharray="2 3"/>' +
      '<text x="' + (x(nIni) - 2).toFixed(1) + '" y="' + (y(tgt) - 5).toFixed(1) + '" text-anchor="end">Target</text>';
    h += '<path d="' + jalur(B) + '" fill="none" stroke="var(--seri-lain)" stroke-width="2" stroke-dasharray="5 4" stroke-linejoin="round"/>';
    if (C.st && A.length < nIni && akhirA) h += '<path d="M' + x(A.length).toFixed(1) + ' ' + y(akhirA).toFixed(1) + ' L' + x(nIni).toFixed(1) + ' ' + y(Math.min(proy, maks)).toFixed(1) + '" fill="none" stroke="var(--indigo)" stroke-width="1.5" stroke-dasharray="1 4" stroke-linecap="round"/>';
    h += '<path d="' + jalur(A) + '" fill="none" stroke="var(--indigo)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>';
    h += '<circle cx="' + x(A.length).toFixed(1) + '" cy="' + y(akhirA).toFixed(1) + '" r="5" fill="var(--indigo)" stroke="#fff" stroke-width="2"/>';
    [1, 8, 15, 22, nH].forEach(function (i) { h += '<text x="' + x(i).toFixed(1) + '" y="' + (T - 5) + '" text-anchor="' + (i === 1 ? 'start' : i === nH ? 'end' : 'middle') + '">' + i + '</text>'; });
    for (var i = 1; i <= nH; i++) {
      var tip = 'Tanggal ' + i + '|Bulan ini: ' + (i <= A.length ? rp(A[i - 1]) : 'belum berjalan') + '|Bulan lalu: ' + (i <= B.length ? rp(B[i - 1]) : '–') + (tgt && i <= nIni ? '|Jalur target: ' + rp(tgt * i / nIni) : '');
      h += '<rect class="kena" data-tip="' + esc(tip) + '" x="' + (x(i) - (W / nH) / 2).toFixed(1) + '" y="0" width="' + (W / nH).toFixed(1) + '" height="' + (T - bawah) + '"/>';
    }
    h += '</svg>';
    var beda = akhirA - samaTgl;
    return '<section class="kartu"><div class="judul-baris"><h2>Laju bulan ini</h2><span class="ket">akumulasi GMV</span></div>' +
      '<div class="legenda"><span><i></i>' + esc(labelYm(ym)) + ' ' + rpRingkas(akhirA) + '</span><span><i class="lalu"></i>' + esc(labelYm(lalu)) + ' ' + rpRingkas(akhirB) + '</span>' + (tgt ? '<span><i class="tgt"></i>Target ' + rpRingkas(tgt) + '</span>' : '') + '</div>' + h +
      '<div class="ket" style="margin-top:6px">Sampai tanggal ' + hariIni + ': ' + (samaTgl || akhirA ? (beda >= 0 ? 'lebih tinggi ' : 'lebih rendah ') + rpRingkas(Math.abs(beda)) + ' dari bulan lalu di tanggal yang sama.' : 'belum ada transaksi di kedua bulan.') + (C.st ? ' Garis titik = proyeksi laju sekarang.' : '') + '</div></section>';
  }

  /* ---------- 7. papan SPT (supervisor) ---------- */
  function barisPapan(i, nama, sub, nilai, delta, lebar, warnaBar, aksi, tip) {
    return '<li><button class="pp-baris"' + aksi + '><span class="no' + (i < 3 ? ' top' + (i + 1) : '') + '">' + (i + 1) + '</span>' +
      '<span class="nm"><b>' + esc(nama) + '</b><small>' + sub + '</small><span class="bar"' + (tip ? ' data-tip="' + esc(tip) + '"' : '') + '><i class="' + (warnaBar || '') + '" style="width:' + Math.max(0, Math.min(100, lebar)).toFixed(1) + '%"></i></span></span>' +
      '<span class="nl"><b>' + nilai + '</b>' + delta + '</span></button></li>';
  }
  function kartuPapanSpt(C) {
    var ym = S.hariIni.slice(0, 7), bulan = S.filter.periode === 'bulan' && !S.filter.dec && !S.filter.brand;
    var nama = unik(((S.master && S.master.spt) || []).concat(C.tr.map(function (t) { return t.spt; })));
    var rows = nama.map(function (s) {
      var a = C.tr.filter(function (t) { return sm(t.spt, s); }), b = C.trL.filter(function (t) { return sm(t.spt, s); }), ld = C.ld.filter(function (l) { return sm(l.spt, s); });
      var g = a.reduce(function (x, t) { return x + t.nilai; }, 0);
      return { s: s, g: g, gL: b.reduce(function (x, t) { return x + t.nilai; }, 0), n: a.length, ld: ld.length, beli: jumlahBeli(ld), tgt: bulan ? targetBulan(ym, s) : 0 };
    }).sort(function (x, y) { return y.g - x.g; });
    var maks = Math.max.apply(null, rows.map(function (x) { return x.g; })) || 1, ada = rows.some(function (x) { return x.tgt; });
    return '<section class="kartu"><div class="judul-baris"><h2>Papan SPT</h2><span class="ket">' + esc(C.label) + (ada ? ' · bar = % target' : '') + '</span></div><ol class="papan">' +
      rows.map(function (x, i) {
        var pct = x.tgt ? x.g / x.tgt * 100 : null;
        var sub = x.n + ' trx · ' + x.ld + ' leads' + (x.ld ? ', ' + x.beli + ' beli' : '') + (pct !== null ? ' · <b class="pct">' + Math.round(pct) + '% target</b>' : '');
        var warna = pct === null ? '' : pct >= Number(S.hariIni.slice(8)) / hariDalamBulan(ym) * 100 ? 'baik' : 'awas';
        return barisPapan(i, x.s, sub, rpRingkas(x.g), htmlDelta(x.g, x.gL), pct !== null ? pct : x.g / maks * 100, warna, ' data-a="dbSpt" data-v="' + esc(x.s) + '"',
          x.s + '|GMV ' + rp(x.g) + (x.tgt ? '|Target ' + rp(x.tgt) : '') + '|Pembanding ' + rp(x.gL));
      }).join('') + '</ol><p class="ket" style="margin-top:8px">Sentuh nama untuk melihat dashboard SPT tersebut.</p></section>';
  }

  /* ---------- 7b. posisi SPT (tampilan SPT, atau supervisor yang memfilter satu SPT) ---------- */
  function kartuPosisi(C) {
    var nama = admin() ? S.filter.spt : S.user.nama, h = '';
    if (admin() && nama) {
      var semua = semuaTrx().filter(function (t) { return t.tgl >= C.r.a && t.tgl <= C.r.z && (!S.filter.dec || sm(t.dec, S.filter.dec)) && (!S.filter.brand || sm(t.brand || 'Tanpa brand', S.filter.brand)); });
      var tim = kelompok(semua, function (t) { return t.spt || '-'; }), tot = tim.reduce(function (a, x) { return a + x.nilai; }, 0);
      var pos = tim.map(function (x) { return x.k.toLowerCase(); }).indexOf(nama.toLowerCase());
      h += '<div class="pos-grid"><div><span>Peringkat GMV</span><b>' + (pos < 0 ? '–' : '#' + (pos + 1)) + '</b><small>dari ' + tim.length + ' SPT bertransaksi</small></div>' +
        '<div><span>Kontribusi ke tim</span><b>' + (tot ? Math.round(C.kini.nilai / tot * 100) : 0) + '%</b><small>' + rpRingkas(C.kini.nilai) + ' dari ' + rpRingkas(tot) + '</small></div></div>';
    }
    var rank = S.leads && S.leads.rank;
    if (rank && rank.length) {
      var urut = rank.slice().sort(function (a, b) { return b.bulan - a.bulan; }), iSaya = -1;
      urut.forEach(function (x, i) { if (sm(x.spt, nama)) iSaya = i; });
      var maks = Math.max.apply(null, urut.map(function (x) { return x.bulan; })) || 1;
      h += '<div class="lbl-kecil">Peringkat leads ' + esc(labelYm(S.leads.bulan || S.hariIni.slice(0, 7))) + (iSaya >= 0 ? ': kamu #' + (iSaya + 1) : '') + '</div><ol class="papan">' +
        urut.slice(0, 5).map(function (x, i) {
          return barisPapan(i, x.spt + (sm(x.spt, nama) ? ' (kamu)' : ''), x.beli + ' beli bulan ini', String(x.bulan), '<small>leads</small>', x.bulan / maks * 100, sm(x.spt, nama) ? 'saya' : '', ' tabindex="-1"', '');
        }).join('') + '</ol>';
      if (iSaya >= 5) h += '<p class="ket">Posisi kamu #' + (iSaya + 1) + ' dengan ' + urut[iSaya].bulan + ' leads.</p>';
    }
    if (!h) return '';
    return '<section class="kartu"><div class="judul-baris"><h2>' + (admin() ? 'Posisi ' + esc(nama) : 'Posisi kamu') + '</h2>' + (admin() ? '<button class="tautan" data-a="dbReset">Semua SPT</button>' : '') + '</div>' + h + '</section>';
  }

  /* ---------- 8. DEC / toko ---------- */
  function kartuToko(C) {
    if (S.filter.dec) return '';
    var kj = kunjDi(C.r.a, C.r.z), nama = unik(C.tr.map(function (t) { return t.dec; }).concat(C.trL.map(function (t) { return t.dec; }), kj.map(function (k) { return k.toko; })));
    var rows = nama.map(function (d) {
      var a = C.tr.filter(function (t) { return sm(t.dec, d); });
      return { d: d, g: a.reduce(function (x, t) { return x + t.nilai; }, 0), gL: C.trL.filter(function (t) { return sm(t.dec, d); }).reduce(function (x, t) { return x + t.nilai; }, 0), n: a.length,
        peng: kj.filter(function (k) { return sm(k.toko, d); }).reduce(function (x, k) { return x + (k.peng || 0); }, 0) };
    }).filter(function (x) { return x.g || x.gL || x.peng; }).sort(function (x, y) { return y.g - x.g || y.gL - x.gL; });
    if (!rows.length) return '';
    var maks = Math.max.apply(null, rows.map(function (x) { return x.g; })) || 1;
    return '<section class="kartu"><div class="judul-baris"><h2>' + (admin() ? 'Performa DEC' : 'DEC kamu') + '</h2><span class="ket">' + esc(C.label) + '</span></div><ol class="papan">' +
      rows.slice(0, 10).map(function (x, i) {
        var sub = x.n + ' trx · ' + titik(x.peng) + ' pengunjung' + (x.peng ? ' · konv. ' + koma1(x.n / x.peng * 100) + '%' : '');
        return barisPapan(i, x.d, (!x.g && x.gL ? '<span class="lencana luar">tanpa transaksi</span> ' : '') + sub, rpRingkas(x.g), htmlDelta(x.g, x.gL), x.g / maks * 100, 'teal', ' data-a="dbDec" data-v="' + esc(x.d) + '"',
          x.d + '|GMV ' + rp(x.g) + '|Pembanding ' + rp(x.gL));
      }).join('') + '</ol></section>';
  }

  /* ---------- 9. corong pengunjung → leads → beli ---------- */
  function kartuFunnel(C) {
    var mulai = (S.leads && S.leads.mulai) || '';
    var b = jumlahBeli(C.ld), tahap = [
      ['Pengunjung DEC', C.kini.peng, 'dari laporan harian'],
      ['Leads tercatat', C.ld.length, C.kini.peng ? koma1(C.ld.length / C.kini.peng * 100) + '% pengunjung' : ''],
      ['Leads beli', b, C.ld.length ? koma1(b / C.ld.length * 100) + '% leads' : ''],
      ['Transaksi', C.kini.n, 'termasuk customer non-leads']
    ];
    var maks = Math.max.apply(null, tahap.map(function (x) { return x[1]; })) || 1;
    var h = '<div class="corong">' + tahap.map(function (x, i) {
      return '<div class="cr"><div class="cr-atas"><span>' + x[0] + '</span><b>' + titik(x[1]) + '</b></div><div class="cr-rel"><i class="c' + (i + 1) + '" style="width:' + Math.max(x[1] ? 2 : 0, x[1] / maks * 100).toFixed(1) + '%"></i></div><small>' + x[2] + '</small></div>';
    }).join('') + '</div>';
    if (admin() && !S.filter.spt && C.ld.length) {
      var per = kelompokLeads(C.ld);
      h += '<div class="lbl-kecil">Konversi leads per SPT</div><div class="tabel-mini">' + per.map(function (x) {
        return '<div><span>' + esc(x.k) + '</span><span>' + x.n + ' leads</span><span>' + x.b + ' beli</span><b>' + Math.round(x.b / x.n * 100) + '%</b></div>';
      }).join('') + '</div>';
    }
    if (mulai && C.r.a < mulai) h += '<p class="ket" style="margin-top:8px">Leads mulai dicatat ' + tglPendek(mulai) + ', jadi periode sebelum itu belum lengkap.</p>';
    return '<section class="kartu"><div class="judul-baris"><h2>Leads → closing</h2><span class="ket">' + esc(C.label) + '</span></div>' + h + '</section>';
  }
  function kelompokLeads(ld) {
    var m = {}, out = [];
    ld.forEach(function (l) { var k = l.spt || '-'; if (!m[k]) { m[k] = { k: k, n: 0, b: 0 }; out.push(m[k]); } m[k].n += 1; if (l.status === 'Beli') m[k].b += 1; });
    return out.sort(function (a, b) { return b.b / b.n - a.b / a.n || b.n - a.n; });
  }

  /* ---------- 10. mix brand & produk ---------- */
  function kartuMix(C) {
    if (!C.tr.length) return '<section class="kartu"><div class="judul-baris"><h2>Mix brand &amp; produk</h2></div>' + kosongKecil() + '</section>';
    var tot = C.kini.nilai || 1, totL = C.lalu.nilai || 0;
    var pb = kelompok(C.tr, function (t) { return t.brand || 'Tanpa brand'; }), pbL = kelompok(C.trL, function (t) { return t.brand || 'Tanpa brand'; });
    var h = '<div class="tumpuk" role="img" aria-label="Porsi GMV per brand">' + pb.map(function (x) {
      return '<i style="flex:' + x.nilai + ';background:' + warnaBrand(x.k) + '" data-tip="' + esc(x.k + '|' + rp(x.nilai) + '|' + Math.round(x.nilai / tot * 100) + '% GMV, ' + x.qty + ' unit') + '"></i>';
    }).join('') + '</div><div class="mix-leg">' + pb.map(function (x) {
      var a = x.nilai / tot * 100, l = pbL.filter(function (y) { return y.k === x.k; })[0];
      return '<div><span><i class="titik-seri" style="background:' + warnaBrand(x.k) + '"></i>' + esc(x.k) + '</span><b>' + Math.round(a) + '%</b><span class="ket">' + rpRingkas(x.nilai) + '</span>' + (totL ? htmlDeltaPoin(a, l ? l.nilai / totL * 100 : 0) : '') + '</div>';
    }).join('') + '</div>';
    var pk = kelompok(C.tr, function (t) { return t.kat || 'Lainnya'; });
    h += '<div class="lbl-kecil">Per kategori</div>' + hbar(pk.slice(0, 5), null, true);
    var sku = {}, urut = [];
    C.tr.forEach(function (t) {
      (t.items && t.items.length ? t.items.map(function (i) { return { k: i.s + (i.t ? ' ' + (i.t === 'Mattress Only' ? 'MO' : i.t) : ''), b: i.b, q: i.q, v: i.q * i.h }; }) : [{ k: t.produk, b: t.brand, q: t.qty, v: t.nilai }]).forEach(function (p) {
        if (!p.k) return;
        if (!sku[p.k]) { sku[p.k] = { k: p.k, b: p.b, q: 0, v: 0 }; urut.push(sku[p.k]); }
        sku[p.k].q += p.q; sku[p.k].v += p.v;
      });
    });
    urut.sort(function (a, b) { return b.v - a.v; });
    if (urut.length) h += '<div class="lbl-kecil">Produk terlaris</div><ol class="top-produk">' + urut.slice(0, 5).map(function (p, i) {
      return '<li><span class="no">' + (i + 1) + '</span><span class="nm"><i class="titik-seri" style="background:' + warnaBrand(p.b) + '"></i>' + esc(p.k) + '</span><span class="nl"><b>' + rpRingkas(p.v) + '</b><small>' + p.q + ' unit</small></span></li>';
    }).join('') + '</ol>';
    return '<section class="kartu"><div class="judul-baris"><h2>Mix brand &amp; produk</h2><span class="ket">' + esc(C.label) + '</span></div>' + h + '</section>';
  }

  function hbar(rows, warna, denganPersen) {
    var maks = Math.max.apply(null, rows.map(function (x) { return x.nilai; })) || 1;
    var total = rows.reduce(function (a, x) { return a + x.nilai; }, 0) || 1;
    return '<div class="hbar">' + rows.map(function (x) {
      var w = warna ? warna(x) : 'var(--indigo)';
      return '<div class="br"><div class="atas"><span>' + (warna ? '<i class="titik-seri" style="background:' + w + '"></i>' : '') + esc(x.k) + '<em>' + x.n + ' trx, ' + x.qty + ' unit</em></span><span>' + rpRingkas(x.nilai) + (denganPersen ? ' <em>' + Math.round(x.nilai / total * 100) + '%</em>' : '') + '</span></div>' +
        '<div class="rel" data-tip="' + esc(x.k + '|' + rp(x.nilai) + '|' + x.n + ' transaksi, ' + x.qty + ' unit') + '"><i style="width:' + (x.nilai / maks * 100).toFixed(1) + '%;background:' + w + '"></i></div></div>';
    }).join('') + '</div>';
  }

  /* ---------- 11. perbandingan 6 bulan ---------- */
  function kartuBulanan() {
    var d = deretBulanan(6).reverse(), ymIni = S.hariIni.slice(0, 7);
    if (!d.length) return '';
    var maks = Math.max.apply(null, d.map(function (x) { return x.v; })) || 1;
    var selesai = d.filter(function (x) { return x.k < ymIni; }).slice(0, 3), rata = selesai.length ? selesai.reduce(function (a, x) { return a + x.v; }, 0) / selesai.length : 0;
    return '<section class="kartu db-penuh"><div class="judul-baris"><h2>Perbandingan bulanan</h2><span class="ket">' + (rata ? 'rata² ' + selesai.length + ' bln ' + rpRingkas(rata) : '') + '</span></div>' +
      '<div class="bln-tabel"><div class="bt-kepala"><span>Bulan</span><span>GMV</span><span>vs bln lalu</span><span>NMV</span><span class="bt-opsi">Trx</span><span class="bt-opsi">Rata²/trx</span></div>' +
      d.map(function (x, i) {
        var sebelum = d[i + 1], ini = x.k === ymIni, pemb = sebelum ? sebelum.v : 0;
        if (ini && sebelum) { var hr = Math.min(Number(S.hariIni.slice(8)), hariDalamBulan(sebelum.k)); pemb = trxDi(sebelum.k + '-01', sebelum.k + '-' + pad2(hr)).reduce(function (a, t) { return a + t.nilai; }, 0); }
        return '<div class="bt-baris' + (ini ? ' ini' : '') + '"><span><b>' + BLN[Number(x.k.slice(5, 7)) - 1] + ' ' + x.k.slice(2, 4) + '</b>' + (ini ? '<small>berjalan</small>' : '') + '</span>' +
          '<span class="bt-gmv"><b>' + rpRingkas(x.v) + '</b><i style="width:' + (x.v / maks * 100).toFixed(1) + '%"></i></span>' +
          '<span>' + (sebelum ? htmlDelta(x.v, pemb) + (ini ? '<small>s.d. tgl sama</small>' : '') : '<span class="d datar">–</span>') + '</span>' +
          '<span>' + rpRingkas(x.r) + '<small>' + (x.v ? Math.round(x.r / x.v * 100) + '%' : '') + '</small></span>' +
          '<span class="bt-opsi">' + x.n + '</span><span class="bt-opsi">' + (x.n ? rpRingkas(x.v / x.n) : '–') + '</span></div>';
      }).join('') + '</div></section>';
  }

  /* ==========================================================================
   * 6. RIWAYAT
   * ======================================================================== */
  function daftarRiwayat() {
    var f = S.rw, q = f.q.trim().toLowerCase();
    return semuaTrx().filter(function (t) {
      if (f.brand && !sm(t.brand || 'Tanpa brand', f.brand)) return false;
      if (f.kat && !sm(t.kat || 'Lainnya', f.kat)) return false;
      if (f.dari && t.tgl < f.dari) return false;
      if (f.sampai && t.tgl > f.sampai) return false;
      if (q && [t.cust, t.produk, t.inv, t.dec, t.spt, t.brand].join(' ').toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : (b.tunda ? 1 : 0) - (a.tunda ? 1 : 0) || (b.row || 0) - (a.row || 0); });
  }

  function htmlItemTrx(t, i) {
    return '<button class="item" data-a="rinci" data-n="' + i + '"><span class="n1">' + esc(t.cust || 'Tanpa nama') + '</span><span class="rp">' + rp(t.nilai) + '</span>' +
      '<span class="n2">' + esc(t.produk) + '</span><span class="qt">' + t.qty + ' unit</span>' +
      '<span class="n3"><span class="titik-seri" style="background:' + warnaBrand(t.brand) + '"></span>' + esc(t.brand || 'Tanpa brand') + '<span>' + esc(t.dec) + '</span>' + (admin() ? '<span>' + esc(t.spt) + '</span>' : '') +
      (t.tunda ? '<span class="lencana tunda">' + (t.galat ? 'ditolak server' : 'menunggu kirim') + '</span>' : '') + (t.luar ? '<span class="lencana luar">di luar blok sheet</span>' : '') + '</span></button>';
  }

  var RW_TAMPIL = [];
  function htmlRiwayat() {
    var f = S.rw, m = S.master || { brand: [], kategori: [] };
    var semua = daftarRiwayat(); RW_TAMPIL = semua.slice(0, f.batas);
    var h = '<div class="cari">' + IK.cari + '<input class="masukan" type="search" data-i="rwCari" value="' + esc(f.q) + '" placeholder="Cari customer, produk, invoice, DEC" aria-label="Cari transaksi"></div>';
    h += '<div class="chip-baris">' + ['', ].concat(m.brand, ['Tanpa brand']).map(function (b) {
      return '<button class="chip kecil' + (sm(f.brand, b) ? ' aktif' : '') + '" data-a="rwBrand" data-v="' + esc(b) + '">' + (b ? '<span class="titik-seri" style="background:' + warnaBrand(b) + '"></span>' + esc(b) : 'Semua brand') + '</button>';
    }).join('') + '</div>';
    var kat = unik(semuaTrx().map(function (t) { return t.kat || 'Lainnya'; }));
    h += '<div class="chip-baris">' + [''].concat(kat).map(function (k) {
      return '<button class="chip kecil' + (sm(f.kat, k) ? ' aktif' : '') + '" data-a="rwKat" data-v="' + esc(k) + '">' + (k ? esc(k) : 'Semua kategori') + '</button>';
    }).join('') + '</div>';
    h += '<div class="dua"><div class="medan"><label for="rwdari">Dari tanggal</label><input class="masukan" id="rwdari" type="date" data-i="rwTgl" data-f="dari" value="' + esc(f.dari) + '"></div>' +
      '<div class="medan"><label for="rwsampai">Sampai tanggal</label><input class="masukan" id="rwsampai" type="date" data-i="rwTgl" data-f="sampai" value="' + esc(f.sampai) + '"></div></div>';
    return h + '<div id="rw-daftar" style="display:grid;gap:10px">' + htmlDaftarRiwayat(semua) + '</div>';
  }
  function htmlDaftarRiwayat(semua) {
    var f = S.rw;
    if (!S.pernahMuat) return '<div class="kartu kosong"><div class="putar" style="margin:0 auto 12px"></div>Mengambil data…</div>';
    if (!semua.length) {
      var adaFilter = f.q || f.brand || f.kat || f.dari || f.sampai;
      return '<div class="kartu kosong">' + IK.struk + '<b>' + (adaFilter ? 'Tidak ada yang cocok' : 'Belum ada transaksi') + '</b>' + (adaFilter ? 'Coba kata kunci lain atau hapus filter.<br><button class="tombol pendek" data-a="rwReset">Hapus filter</button>' : 'Transaksi yang dicatat akan muncul di sini.') + '</div>';
    }
    var tot = semua.reduce(function (a, t) { return a + t.nilai; }, 0);
    var h = '<div class="ket" style="padding:0 4px">' + semua.length + ' transaksi, total ' + rp(tot) + '</div>', tglKini = '', buka = false;
    RW_TAMPIL.forEach(function (t, i) {
      if (t.tgl !== tglKini) {
        if (buka) h += '</div>';
        var hari = semua.filter(function (x) { return x.tgl === t.tgl; });
        h += '<div class="tgl-grup"><span>' + esc(tglLabel(t.tgl)) + (t.tgl === S.hariIni ? ' (hari ini)' : '') + '</span><span>' + rpRingkas(hari.reduce(function (a, x) { return a + x.nilai; }, 0)) + '</span></div><div class="daftar">';
        tglKini = t.tgl; buka = true;
      }
      h += htmlItemTrx(t, i);
    });
    if (buka) h += '</div>';
    if (semua.length > RW_TAMPIL.length) h += '<button class="tombol garis penuh" data-a="rwLagi">Tampilkan ' + Math.min(40, semua.length - RW_TAMPIL.length) + ' berikutnya</button>';
    return h;
  }
  function segarkanDaftarRiwayat() {
    var el = document.getElementById('rw-daftar'); if (!el) return;
    var semua = daftarRiwayat(); RW_TAMPIL = semua.slice(0, S.rw.batas); el.innerHTML = htmlDaftarRiwayat(semua);
  }

  function bolehUbah(t) {
    if (t.tunda) return false;
    if (admin()) return true;
    return S.sptBolehUbah && sm(t.spt, S.user.nama) && t.tgl >= geser(S.hariIni, -S.batasMundur);
  }

  var RINCI = null;
  function bukaRinci(t) {
    RINCI = t;
    function b(l, v) { return v === '' || v === null || v === undefined ? '' : '<div><dt>' + l + '</dt><dd>' + v + '</dd></div>'; }
    var item = t.items && t.items.length ? t.items.map(function (i) { return esc(i.q + ' × ' + i.s + (i.t ? ' ' + i.t : '') + (i.u ? ' ' + i.u : '')) + '<br><span class="ket">' + rp(i.h) + ' per unit' + (i.sku ? ', SKU ' + esc(i.sku) : '') + '</span>'; }).join('<br>') : esc(t.produk);
    var h = kepalaLembar('Rincian transaksi') + '<div class="li"><div><div class="ket">' + esc(tglPanjang(t.tgl)) + '</div><div style="font-size:28px;font-weight:800;letter-spacing:-.02em">' + rp(t.nilai) + '</div></div><dl class="rinci">' +
      b('Customer', esc(t.cust)) + b('Produk', item) + b('Qty', t.qty + ' unit') + b('Brand', '<span class="titik-seri" style="background:' + warnaBrand(t.brand) + '"></span> ' + esc(t.brand || 'Tanpa brand')) + b('Kategori', esc(t.kat)) +
      b('DEC', esc(t.dec)) + b('SPT', esc(t.spt)) + b('No. invoice', esc(t.inv || 'Belum diisi')) + b('Realisasi', t.real === null || t.real === undefined ? 'Belum diisi' : rp(t.real)) + b(t.app ? 'Catatan' : 'Keterangan', esc(t.app ? t.cat : (t.cat || t.ket))) + '</dl>';
    if (t.tunda) h += '<div class="pita tunda">' + (t.galat ? 'Ditolak server: ' + esc(t.galat) : 'Tersimpan di HP ini dan akan terkirim otomatis saat ada sinyal.') + '</div>';
    else if (t.luar) h += '<div class="pita tunda">Baris ini diketik di luar blok bulan pada sheet Invoice, jadi belum masuk subtotal sheet.</div>';
    else if (!t.app) h += '<p class="ket">Data yang diketik langsung di spreadsheet. Perubahan dari sini hanya mengubah sheet Invoice; Daily Report tidak ikut diubah.</p>';
    h += '</div>';
    if (bolehUbah(t)) h += '<div class="lb"><div class="dua"><button class="tombol bahaya" data-a="tanyaHapus">Hapus</button><button class="tombol" data-a="ubahTrx">Ubah</button></div></div>';
    else if (t.tunda) h += '<div class="lb"><button class="tombol bahaya penuh" data-a="batalAntre">Batalkan data ini</button></div>';
    else if (!admin()) h += '<div class="lb"><p class="ket" style="text-align:center">Ada yang keliru? Minta supervisor mengubahnya.</p></div>';
    bukaLembar(h);
  }

  function tanyaHapus() {
    var t = RINCI;
    bukaLembar(kepalaLembar('Hapus transaksi?', 'Batal') + '<div class="li"><div class="tegas"><b>' + esc(t.cust) + ', ' + rp(t.nilai) + '</b><p>' + esc(tglPanjang(t.tgl)) + '. Baris ini akan dihapus dari sheet Invoice' + (t.app ? ' dan angka order di Daily Report dikurangi' : '') + '. Tindakan ini tidak bisa dibatalkan.</p></div></div>' +
      '<div class="lb"><div class="dua"><button class="tombol garis" data-a="tutup">Batal</button><button class="tombol bahaya" data-a="hapusTrx" id="btn-hapus">Ya, hapus</button></div></div>', { kunci: true });
  }

  /* ==========================================================================
   * 7. FORMULIR TRANSAKSI
   * ======================================================================== */
  function tokoHariIni(spt) {
    var k = S.data.kunj.filter(function (x) { return x.tgl === S.hariIni && sm(x.spt, spt) && x.toko; });
    return k.length ? k[k.length - 1].toko : '';
  }
  function kunciProduk(g) { return g.b + '|' + g.s + '|' + g.t; }
  function totalItem() { return F.items.reduce(function (a, i) { return a + i.q * i.h; }, 0); }

  function bukaFormTrx(t) {
    if (!S.master) { toast('Data produk belum termuat. Tunggu sebentar lalu coba lagi.', 'gagal'); return; }
    if (t) {
      F = { ref: { id: t.id, row: t.row, fp: t.fp }, tgl: t.tgl, spt: t.spt, dec: t.dec, cust: t.cust, inv: t.inv || '', cat: t.cat || '',
        items: t.items ? JSON.parse(JSON.stringify(t.items)) : [], bebas: !(t.items && t.items.length), produk: t.produk, qty: t.qty, brand: t.brand || '', kat: t.kat || '',
        nilai: t.nilai, nilaiManual: true, real: t.real, cari: '', pilih: null, galat: {}, sibuk: false };
    } else {
      var spt = admin() ? (S.pref.spt || '') : S.user.nama;
      F = { ref: null, id: idBaru(), tgl: S.hariIni, spt: spt, dec: tokoHariIni(spt) || S.pref.dec || '', cust: '', inv: '', cat: '', items: [], bebas: false,
        nilai: 0, nilaiManual: false, real: null, cari: '', pilih: null, galat: {}, sibuk: false };
    }
    bukaLembar('<div id="form-trx" style="display:contents"></div>', { penuh: true, kunci: true });
    gambarFormTrx();
  }

  function seringDipakai() {
    var hit = {}, urut = [];
    S.pref.sering.forEach(function (k, i) { hit[k] = 1000 - i; });
    S.data.trx.forEach(function (t) { (t.items || []).forEach(function (i) { var k = i.b + '|' + i.s + '|' + i.t; hit[k] = (hit[k] || 0) + i.q; }); });
    S.master.produk.forEach(function (g) { if (hit[kunciProduk(g)]) urut.push(g); });
    urut.sort(function (a, b) { return hit[kunciProduk(b)] - hit[kunciProduk(a)]; });
    if (urut.length < 4) S.master.produk.forEach(function (g) { if (urut.length < 6 && urut.indexOf(g) < 0 && /mattress only/i.test(g.t)) urut.push(g); });
    return urut.slice(0, 6);
  }

  function cariProduk(q) {
    var kata = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!kata.length) return [];
    return S.master.produk.filter(function (g) {
      var h = (g.b + ' ' + g.s + ' ' + g.t + ' ' + g.k + (/mattress only/i.test(g.t) ? ' mo' : '') + (/full set/i.test(g.t) ? ' fs fullset' : '')).toLowerCase();
      return kata.every(function (w) { return h.indexOf(w) >= 0; });
    }).slice(0, 40);
  }
  function htmlHasilCari() {
    if (F.pilih !== null) {
      var g = S.master.produk[F.pilih];
      return '<div class="ukuran"><div class="jdl"><span><span class="titik-seri" style="background:' + warnaBrand(g.b) + '"></span> ' + esc(g.s) + (g.t ? ' <span class="ket">' + esc(g.t) + '</span>' : '') + '</span><button class="tautan" data-a="batalPilih">Ganti produk</button></div>' +
        '<div class="ket">Pilih ukuran</div><div class="chip-bungkus">' + g.v.map(function (v, i) { return '<button class="chip" data-a="pilihUkuran" data-v="' + i + '"><b>' + esc(v[0] || 'Standar') + '</b><small>' + rp(v[1]) + '</small></button>'; }).join('') + '</div></div>';
    }
    if (!F.cari.trim()) {
      var s = seringDipakai();
      return s.length ? '<div class="ket">Sering dipakai</div><div class="chip-bungkus">' + s.map(function (g) {
        return '<button class="chip kecil" data-a="pilihProduk" data-p="' + S.master.produk.indexOf(g) + '"><span class="titik-seri" style="background:' + warnaBrand(g.b) + '"></span>' + esc(g.s) + (g.t ? ' <small>' + esc(g.t === 'Mattress Only' ? 'MO' : g.t) + '</small>' : '') + '</button>';
      }).join('') + '</div>' : '';
    }
    var hasil = cariProduk(F.cari);
    if (!hasil.length) return '<div class="hasil-cari"><div class="nihil">Tidak ada produk bernama "' + esc(F.cari) + '" di Master Pricing.</div></div>';
    return '<div class="hasil-cari">' + hasil.map(function (g) {
      var hrg = g.v.map(function (v) { return v[1]; });
      return '<button data-a="pilihProduk" data-p="' + S.master.produk.indexOf(g) + '"><b>' + esc(g.s) + (g.t ? ' ' + esc(g.t) : '') + '</b><span><span class="titik-seri" style="background:' + warnaBrand(g.b) + '"></span>' + esc(g.b) + ', mulai ' + rpRingkas(Math.min.apply(null, hrg)) + '</span></button>';
    }).join('') + '</div>';
  }

  function htmlKeranjang() {
    if (!F.items.length) return '';
    return '<div class="keranjang">' + F.items.map(function (i, n) {
      return '<div class="brg"><div><b>' + esc(i.s) + (i.t ? ' ' + esc(i.t) : '') + '</b><div class="dt"><span class="titik-seri" style="background:' + warnaBrand(i.b) + '"></span>' + esc(i.u || 'Standar') + '<span>' + rp(i.h) + '</span></div></div>' +
        '<div class="langkah"><button data-a="qty" data-n="' + n + '" data-d="-1" aria-label="Kurangi">−</button><output>' + i.q + '</output><button data-a="qty" data-n="' + n + '" data-d="1" aria-label="Tambah">+</button></div>' +
        '<button class="hapus" data-a="buangItem" data-n="' + n + '">Hapus</button></div>';
    }).join('') + '</div>';
  }

  function gambarFormTrx() {
    var el = document.getElementById('form-trx'); if (!el || !F) return;
    var m = S.master, g = F.galat, li = el.querySelector('.li'), gulir = li ? li.scrollTop : 0;
    function salah(k) { return g[k] ? ' salah' : ''; }
    function pesan(k) { return g[k] ? '<div class="galat">' + esc(g[k]) + '</div>' : ''; }
    var kemarin = geser(S.hariIni, -1);
    var h = kepalaLembar(F.ref ? 'Ubah transaksi' : 'Transaksi baru', 'Batal') + '<div class="li">';

    h += '<div class="medan' + salah('tgl') + '"><div class="lbl">Tanggal</div><div class="chip-bungkus">' +
      '<button class="chip' + (F.tgl === S.hariIni ? ' aktif' : '') + '" data-a="trxTgl" data-v="' + S.hariIni + '">Hari ini</button>' +
      '<button class="chip' + (F.tgl === kemarin ? ' aktif' : '') + '" data-a="trxTgl" data-v="' + kemarin + '">Kemarin</button>' +
      '<input class="masukan" type="date" style="width:auto;flex:1;min-width:150px;height:40px;font-size:14px" data-i="trxTglPilih" value="' + esc(F.tgl) + '" max="' + S.hariIni + '" aria-label="Pilih tanggal lain"></div>' + pesan('tgl') + '</div>';

    if (admin()) {
      h += '<div class="medan' + salah('spt') + '"><label for="f-spt">Nama SPT</label><select class="masukan" id="f-spt" data-i="trxSpt"><option value="">Pilih SPT</option>' +
        unik(m.spt.concat(F.spt ? [F.spt] : [])).map(function (s) { return '<option' + (sm(s, F.spt) ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' + pesan('spt') + '</div>';
    }

    h += '<div class="medan' + salah('dec') + '"><div class="lbl">DEC / toko</div><div class="chip-bungkus">' + unik(m.toko.concat(F.dec ? [F.dec] : [])).map(function (t) {
      return '<button class="chip kecil' + (sm(t, F.dec) ? ' aktif' : '') + '" data-a="trxDec" data-v="' + esc(t) + '">' + esc(t) + '</button>';
    }).join('') + '</div>' + pesan('dec') + '</div>';

    h += '<div class="medan' + salah('cust') + '"><label for="f-cust">Nama customer</label><input class="masukan" id="f-cust" data-i="trxTeks" data-f="cust" value="' + esc(F.cust) + '" autocomplete="off" autocapitalize="words" placeholder="Nama sesuai nota" maxlength="80">' + pesan('cust') + '</div>';

    if (F.bebas) {
      h += '<div class="medan' + salah('produk') + '"><label for="f-produk">Produk / detail</label><input class="masukan" id="f-produk" data-i="trxTeks" data-f="produk" value="' + esc(F.produk) + '" maxlength="200">' + pesan('produk') + '</div>' +
        '<div class="dua"><div class="medan"><label for="f-brand">Brand</label><select class="masukan" id="f-brand" data-i="trxTeks" data-f="brand"><option value="">Tanpa brand</option>' + m.brand.map(function (b) { return '<option' + (sm(b, F.brand) ? ' selected' : '') + '>' + esc(b) + '</option>'; }).join('') + '</select></div>' +
        '<div class="medan"><label for="f-kat">Kategori</label><select class="masukan" id="f-kat" data-i="trxTeks" data-f="kat"><option value="">Lainnya</option>' + unik(m.kategori.concat(F.kat ? [F.kat] : [])).map(function (k) { return '<option' + (sm(k, F.kat) ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('') + '</select></div></div>' +
        '<div class="medan' + salah('qty') + '"><div class="lbl">Qty</div><div class="langkah"><button data-a="qtyBebas" data-d="-1" aria-label="Kurangi">−</button><output>' + F.qty + '</output><button data-a="qtyBebas" data-d="1" aria-label="Tambah">+</button></div>' + pesan('qty') +
        '<button class="tautan" data-a="pakaiKatalog" style="justify-self:start;padding:6px 0">Pilih ulang produk dari Master Pricing</button></div>';
    } else {
      h += '<div class="medan' + salah('items') + '"><label for="f-cari">Produk<small>' + (F.items.length ? F.items.length + ' jenis dipilih' : 'dari Master Pricing') + '</small></label>' + htmlKeranjang() +
        (F.pilih === null ? '<div class="cari">' + IK.cari + '<input class="masukan" id="f-cari" type="search" data-i="trxCari" value="' + esc(F.cari) + '" autocomplete="off" placeholder="' + (F.items.length ? 'Tambah produk lain' : 'Ketik nama, mis. savoia') + '"></div>' : '') +
        '<div id="hasil">' + htmlHasilCari() + '</div>' + pesan('items') + '</div>';
    }

    var hitung = F.bebas ? null : totalItem();
    h += '<div class="medan' + salah('nilai') + '"><label for="f-nilai">Nilai order<small>' + (hitung !== null && F.nilaiManual && hitung !== F.nilai && hitung ? 'harga master ' + rp(hitung) : 'sesuai nota') + '</small></label>' +
      '<div class="awalan"><span>Rp</span><input class="masukan" id="f-nilai" inputmode="numeric" autocomplete="off" data-i="trxNilai" value="' + (F.nilai ? titik(F.nilai) : '') + '" placeholder="0"></div>' + pesan('nilai') +
      (hitung !== null && F.nilaiManual && hitung && hitung !== F.nilai ? '<button class="tautan" data-a="nilaiMaster" style="justify-self:start;padding:4px 0">Pakai harga master ' + rp(hitung) + '</button>' : '') + '</div>';

    h += '<div class="medan"><label for="f-inv">No. invoice<small>boleh menyusul</small></label><input class="masukan" id="f-inv" data-i="trxTeks" data-f="inv" value="' + esc(F.inv) + '" autocomplete="off" autocapitalize="characters" maxlength="60" placeholder="Kosongkan bila belum ada"></div>';
    if (admin() && F.ref) {
      h += '<div class="medan' + salah('real') + '"><label for="f-real">Realisasi<small>diisi supervisor</small></label><div class="awalan"><span>Rp</span><input class="masukan" id="f-real" inputmode="numeric" autocomplete="off" data-i="trxReal" value="' + (F.real === null || F.real === undefined ? '' : titik(F.real)) + '" placeholder="Belum ada"></div>' + pesan('real') + '</div>';
    }
    h += '<div class="medan"><label for="f-cat">Catatan<small>opsional</small></label><input class="masukan" id="f-cat" data-i="trxTeks" data-f="cat" value="' + esc(F.cat) + '" maxlength="200" placeholder="Mis. free bantal, kirim Sabtu"></div>';
    h += '</div>';

    var qty = F.bebas ? F.qty : F.items.reduce(function (a, i) { return a + i.q; }, 0);
    h += '<div class="lb"><div class="ringkas"><span>' + qty + ' unit</span><b id="f-total">' + rp(F.nilai) + '</b></div>' +
      '<button class="tombol utama-btn penuh" data-a="simpanTrx"' + (F.sibuk ? ' disabled' : '') + '>' + (F.sibuk ? '<span class="putar kecil putih"></span> Menyimpan…' : F.ref ? 'Simpan perubahan' : 'Simpan transaksi') + '</button></div>';
    el.innerHTML = h;
    var liBaru = el.querySelector('.li'); if (liBaru) liBaru.scrollTop = gulir;
  }

  function periksaTrx() {
    var g = {};
    if (!F.tgl) g.tgl = 'Pilih tanggal.';
    else if (F.tgl > S.hariIni) g.tgl = 'Tanggal tidak boleh di masa depan.';
    else if (!admin() && F.tgl < geser(S.hariIni, -S.batasMundur)) g.tgl = 'Paling lama ' + S.batasMundur + ' hari ke belakang. Lebih lama dari itu minta supervisor.';
    if (!F.spt) g.spt = 'Pilih SPT.';
    if (!F.dec) g.dec = 'Pilih DEC tempat transaksi.';
    if (!F.cust.trim()) g.cust = 'Isi nama customer.';
    if (F.bebas) { if (!String(F.produk || '').trim()) g.produk = 'Isi produk.'; if (!(F.qty >= 1)) g.qty = 'Qty minimal 1.'; }
    else if (!F.items.length) g.items = 'Pilih minimal satu produk.';
    if (!(F.nilai > 0)) g.nilai = 'Nilai order harus lebih dari 0.';
    F.galat = g;
    return !Object.keys(g).length;
  }

  function simpanTrx() {
    if (!F || F.sibuk) return;
    if (!periksaTrx()) {
      gambarFormTrx(); toast('Masih ada yang perlu dilengkapi.', 'gagal');
      var s = document.querySelector('#form-trx .salah'); if (s) s.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }
    var trx = { tgl: F.tgl, spt: F.spt, dec: F.dec, cust: F.cust.trim(), inv: F.inv.trim(), cat: F.cat.trim(), nilai: F.nilai, real: F.real };
    if (F.bebas) { trx.produk = F.produk.trim(); trx.qty = F.qty; trx.brand = F.brand; trx.kat = F.kat; } else trx.items = F.items;
    if (!F.ref) trx.id = F.id;
    var isi = F.ref ? { trx: trx, ref: F.ref } : { trx: trx }, baru = !F.ref;
    F.sibuk = true; gambarFormTrx();

    S.pref.dec = F.dec; if (admin()) S.pref.spt = F.spt;
    if (!F.bebas) S.pref.sering = unik(F.items.map(function (i) { return i.b + '|' + i.s + '|' + i.t; }).concat(S.pref.sering)).slice(0, 8);
    simpan(LS.pref, S.pref);

    api('trxSimpan', isi).then(function (res) {
      terima(res); tutupLembar(); gambar();
      toast(baru ? 'Transaksi tersimpan ke spreadsheet.' : 'Perubahan tersimpan.');
    }).catch(function (e) {
      if (e.kode === 'SESI') { tanganiGalat(e); return; }
      if (baru && (galatJaringan(e) || e.kode === 'SIBUK')) {            // tanpa sinyal: simpan di HP, kirim nanti
        S.antre.push({ aksi: 'trxSimpan', isi: isi, waktu: Date.now() }); simpanAntre();
        tutupLembar(); gambar();
        toast('Tidak ada sinyal. Tersimpan di HP dan dikirim otomatis nanti.');
        return;
      }
      if (F) { F.sibuk = false; gambarFormTrx(); }
      tanganiGalat(e);
    });
  }

  /* ==========================================================================
   * 8. LAPORAN HARIAN
   * ======================================================================== */
  function jamKeInput(s) { var m = String(s || '').match(/^(\d{1,2})[.:](\d{2})$/); return m ? pad2(Number(m[1])) + ':' + m[2] : ''; }
  function libur(k) { return /off|cuti/i.test((k.akt || '') + ' ' + (k.jd || '')); }

  function htmlHarian() {
    if (!S.pernahMuat) return '<div class="kartu kosong"><div class="putar" style="margin:0 auto 12px"></div>Mengambil data…</div>';
    var saya = S.user.nama, h = '';
    var hariIni = S.data.kunj.filter(function (k) { return k.tgl === S.hariIni && (admin() || sm(k.spt, saya)); });
    if (admin()) {
      var sudah = unik(hariIni.map(function (k) { return k.spt; })), belum = (S.master ? S.master.spt : []).filter(function (s) { return !sudah.some(function (x) { return sm(x, s); }); });
      h += '<section class="kartu"><div class="judul-baris"><h2>Hari ini</h2><span class="ket">' + sudah.length + ' dari ' + (S.master ? S.master.spt.length : 0) + ' SPT sudah lapor</span></div>' +
        (belum.length ? '<p class="ket" style="margin-bottom:12px">Belum lapor: ' + esc(belum.join(', ')) + '</p>' : '<p class="ket naik" style="margin-bottom:12px">Semua SPT sudah lapor.</p>') +
        '<button class="tombol penuh" data-a="harianBaru">Isi laporan untuk SPT</button></section>';
    } else {
      var ada = hariIni[hariIni.length - 1];
      h += '<section class="kartu"><div class="judul-baris"><h2>Hari ini</h2><span class="ket">' + esc(tglPendek(S.hariIni)) + '</span></div>' +
        (ada ? '<p style="font-weight:700;margin-bottom:4px">' + (libur(ada) ? 'Off / Cuti' : esc(ada.toko || 'Toko belum diisi') + ', ' + esc(ada.akt || 'aktivitas belum diisi')) + '</p><p class="ket" style="margin-bottom:12px">' + (libur(ada) ? 'Tercatat libur.' : 'Datang ' + esc(ada.jd || '–') + ', pulang ' + esc(ada.jp || 'belum diisi') + ', pengunjung ' + (ada.peng === null ? 'belum diisi' : ada.peng) + '.') + '</p><div class="dua"><button class="tombol" data-a="harianUbah" data-row="' + ada.row + '">Lengkapi</button><button class="tombol garis" data-a="harianBaru">Toko lain</button></div>'
          : '<p class="ket" style="margin-bottom:12px">Belum ada laporan hari ini. Isi saat tiba di toko, lengkapi lagi sebelum pulang.</p><button class="tombol utama-btn penuh" data-a="harianBaru">Isi laporan hari ini</button>') + '</section>';
    }
    var awal = geser(S.hariIni, -13);
    var daftar = S.data.kunj.filter(function (k) { return k.tgl >= awal && (admin() || sm(k.spt, saya)); }).sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.row - a.row; });
    h += '<div class="tgl-grup"><span>14 hari terakhir</span><span>' + daftar.length + ' laporan</span></div>';
    if (!daftar.length) return h + '<div class="kartu kosong">' + IK.harian + '<b>Belum ada laporan</b>Laporan harian yang diisi akan muncul di sini.</div>';
    h += '<div class="daftar">' + daftar.map(function (k) {
      return '<button class="item" data-a="harianUbah" data-row="' + k.row + '"><span class="n1">' + (libur(k) ? 'Off / Cuti' : esc(k.toko || 'Tanpa toko')) + (admin() ? ' <span style="font-weight:600;color:var(--tinta-3)">' + esc(k.spt) + '</span>' : '') + '</span><span class="rp">' + (k.nilai ? rpRingkas(k.nilai) : '') + '</span>' +
        '<span class="n2">' + esc(tglLabel(k.tgl)) + (libur(k) ? '' : ', ' + esc(k.jd || '–') + ' – ' + esc(k.jp || '–')) + '</span><span class="qt">' + (k.qty ? k.qty + ' unit' : '') + '</span>' +
        '<span class="n3">' + (k.akt && !libur(k) ? '<span class="lencana">' + esc(k.akt) + '</span>' : '') + (k.peng !== null && !libur(k) ? '<span>' + k.peng + ' pengunjung</span>' : '') + (k.pros ? '<span>' + k.pros + ' prospek</span>' : '') + '</span></button>';
    }).join('') + '</div>';
    return h;
  }

  function bukaFormHarian(k) {
    if (!S.master) return;
    if (k) H = { ref: { row: k.row, fp: k.fp }, tgl: k.tgl, spt: k.spt, toko: k.toko, akt: k.akt, jd: jamKeInput(k.jd), jp: jamKeInput(k.jp), peng: k.peng, pros: k.pros, tl: k.tl || '', adaOrder: k.qty > 0, galat: {}, sibuk: false };
    else {
      var spt = admin() ? '' : S.user.nama, d = new Date();
      H = { ref: null, tgl: S.hariIni, spt: spt, toko: S.pref.dec || '', akt: '', jd: pad2(d.getHours()) + ':' + pad2(Math.floor(d.getMinutes() / 5) * 5), jp: '', peng: null, pros: null, tl: '', galat: {}, sibuk: false };
    }
    bukaLembar('<div id="form-harian" style="display:contents"></div>', { penuh: true, kunci: true });
    gambarFormHarian();
  }

  function gambarFormHarian() {
    var el = document.getElementById('form-harian'); if (!el || !H) return;
    var m = S.master, g = H.galat, li = el.querySelector('.li'), gulir = li ? li.scrollTop : 0, off = /off|cuti/i.test(H.akt);
    function salah(k) { return g[k] ? ' salah' : ''; }
    function pesan(k) { return g[k] ? '<div class="galat">' + esc(g[k]) + '</div>' : ''; }
    function langkah(f, v) { return '<div class="langkah" style="grid-template-columns:44px 64px 44px"><button data-a="hLangkah" data-f="' + f + '" data-d="-1" aria-label="Kurangi">−</button><input inputmode="numeric" data-i="hAngka" data-f="' + f + '" value="' + (v === null || v === undefined ? '' : v) + '" placeholder="–" aria-label="Jumlah"><button data-a="hLangkah" data-f="' + f + '" data-d="1" aria-label="Tambah">+</button></div>'; }
    var kemarin = geser(S.hariIni, -1);
    var h = kepalaLembar(H.ref ? 'Lengkapi laporan' : 'Laporan harian', 'Batal') + '<div class="li">';
    if (H.ref) h += '<div><div class="ket">' + esc(tglPanjang(H.tgl)) + '</div><div style="font-size:18px;font-weight:800">' + esc(H.spt) + '</div></div>';
    else {
      h += '<div class="medan' + salah('tgl') + '"><div class="lbl">Tanggal</div><div class="chip-bungkus"><button class="chip' + (H.tgl === S.hariIni ? ' aktif' : '') + '" data-a="hTgl" data-v="' + S.hariIni + '">Hari ini</button><button class="chip' + (H.tgl === kemarin ? ' aktif' : '') + '" data-a="hTgl" data-v="' + kemarin + '">Kemarin</button>' +
        '<input class="masukan" type="date" style="width:auto;flex:1;min-width:150px;height:40px;font-size:14px" data-i="hTglPilih" value="' + esc(H.tgl) + '" max="' + S.hariIni + '" aria-label="Pilih tanggal lain"></div>' + pesan('tgl') + '</div>';
      if (admin()) h += '<div class="medan' + salah('spt') + '"><label for="h-spt">Nama SPT</label><select class="masukan" id="h-spt" data-i="hTeks" data-f="spt"><option value="">Pilih SPT</option>' + m.spt.map(function (s) { return '<option' + (sm(s, H.spt) ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' + pesan('spt') + '</div>';
    }
    h += '<div class="medan' + salah('akt') + '"><div class="lbl">Aktivitas</div><div class="chip-bungkus">' + m.aktivitas.map(function (a) { return '<button class="chip kecil' + (sm(a, H.akt) ? ' aktif' : '') + '" data-a="hAkt" data-v="' + esc(a) + '">' + esc(a) + '</button>'; }).join('') + '</div>' + pesan('akt') + '</div>';
    if (!off) {
      h += '<div class="medan' + salah('toko') + '"><div class="lbl">Toko / DEC' + (H.adaOrder ? '<small>terkunci, sudah ada order</small>' : '') + '</div><div class="chip-bungkus">' + m.toko.map(function (t) { return '<button class="chip kecil' + (sm(t, H.toko) ? ' aktif' : '') + '" data-a="hToko" data-v="' + esc(t) + '"' + (H.adaOrder && !sm(t, H.toko) ? ' disabled style="opacity:.4"' : '') + '>' + esc(t) + '</button>'; }).join('') + '</div>' + pesan('toko') + '</div>';
      h += '<div class="dua"><div class="medan"><label for="h-jd">Jam datang</label><input class="masukan" id="h-jd" type="time" data-i="hTeks" data-f="jd" value="' + esc(H.jd) + '"></div><div class="medan"><label for="h-jp">Jam pulang</label><input class="masukan" id="h-jp" type="time" data-i="hTeks" data-f="jp" value="' + esc(H.jp) + '"></div></div>';
      if (prospekOtomatis(H.tgl)) {
        var nPros = prospekLead(H.tgl, H.spt, H.toko);
        h += '<div class="dua"><div class="medan"><div class="lbl">Pengunjung</div>' + langkah('peng', H.peng) + '</div><div class="medan"><div class="lbl">Prospek baru<small>otomatis</small></div><div class="ld-otomatis"><b>' + nPros + '</b><span>dari tab Leads</span></div></div></div>' +
          '<p class="ket" style="margin-top:-8px">Pengunjung: perkiraan orang yang melihat area matras. Prospek dihitung dari customer yang dicatat nama dan nomornya di tab Leads' + (H.toko ? ' untuk toko ' + esc(H.toko) : '') + '.</p>';
      } else {
        h += '<div class="dua"><div class="medan"><div class="lbl">Pengunjung</div>' + langkah('peng', H.peng) + '</div><div class="medan"><div class="lbl">Prospek baru</div>' + langkah('pros', H.pros) + '</div></div>' +
          '<p class="ket" style="margin-top:-8px">Pengunjung: perkiraan orang yang melihat area matras. Prospek: yang berhasil diambil nama dan nomornya.</p>';
      }
    } else h += '<p class="ket">Toko, jam, dan pengunjung dikosongkan untuk hari libur.</p>';
    h += '<div class="medan"><label for="h-tl">Tindak lanjut<small>opsional</small></label><input class="masukan" id="h-tl" data-i="hTeks" data-f="tl" value="' + esc(H.tl) + '" maxlength="200" placeholder="Mis. ajukan restock ke buyer, Senin"></div></div>';
    h += '<div class="lb">' + (H.ref && admin() && !H.adaOrder ? '<div class="dua"><button class="tombol bahaya" data-a="hapusHarian">Hapus</button>' : '') +
      '<button class="tombol utama-btn' + (H.ref && admin() && !H.adaOrder ? '' : ' penuh') + '" data-a="simpanHarian"' + (H.sibuk ? ' disabled' : '') + '>' + (H.sibuk ? '<span class="putar kecil putih"></span> Menyimpan…' : 'Simpan laporan') + '</button>' + (H.ref && admin() && !H.adaOrder ? '</div>' : '') + '</div>';
    el.innerHTML = h;
    var liBaru = el.querySelector('.li'); if (liBaru) liBaru.scrollTop = gulir;
  }

  function simpanHarian() {
    if (!H || H.sibuk) return;
    var g = {}, off = /off|cuti/i.test(H.akt);
    if (!H.spt) g.spt = 'Pilih SPT.';
    if (!H.akt) g.akt = 'Pilih aktivitas.';
    if (!off && !H.toko) g.toko = 'Pilih toko.';
    if (H.tgl > S.hariIni) g.tgl = 'Tanggal tidak boleh di masa depan.';
    else if (!admin() && H.tgl < geser(S.hariIni, -S.batasMundur)) g.tgl = 'Paling lama ' + S.batasMundur + ' hari ke belakang.';
    H.galat = g;
    if (Object.keys(g).length) { gambarFormHarian(); toast('Masih ada yang perlu dilengkapi.', 'gagal'); return; }
    var isi = { kunj: { tgl: H.tgl, spt: H.spt, toko: H.toko, akt: H.akt, jd: H.jd, jp: H.jp, peng: H.peng, pros: H.pros, tl: H.tl.trim() } };
    if (H.ref) isi.ref = H.ref;
    var baru = !H.ref;
    H.sibuk = true; gambarFormHarian();
    if (!off && H.toko) { S.pref.dec = H.toko; simpan(LS.pref, S.pref); }
    api('harianSimpan', isi).then(function (res) { terima(res); tutupLembar(); gambar(); toast('Laporan harian tersimpan.'); })
      .catch(function (e) {
        if (e.kode === 'SESI') { tanganiGalat(e); return; }
        if (baru && (galatJaringan(e) || e.kode === 'SIBUK')) {
          S.antre.push({ aksi: 'harianSimpan', isi: isi, waktu: Date.now() }); simpanAntre(); tutupLembar(); gambar();
          toast('Tidak ada sinyal. Laporan tersimpan di HP dan dikirim otomatis nanti.'); return;
        }
        if (H) { H.sibuk = false; gambarFormHarian(); }
        tanganiGalat(e);
      });
  }

  /* ==========================================================================
   * 8b. LEADS CUSTOMER — nama + nomor HP customer yang datang (beli/belum),
   * ranking leads per SPT, dan tombol cepat WhatsApp/telepon untuk follow-up.
   * ======================================================================== */
  var BUDGET_LD = ['< 3 jt', '3 - 5 jt', '5 - 10 jt', '> 10 jt', 'Belum tahu'];
  var UKURAN_LD = ['100x200', '120x200', '160x200', '180x200', '200x200', 'Lainnya'];

  function normHp(s) {
    var d = String(s || '').replace(/[^0-9]/g, '');
    if (d.indexOf('62') === 0) d = '0' + d.slice(2); else if (d.indexOf('8') === 0) d = '0' + d;
    return /^08[0-9]{7,12}$/.test(d) ? d : '';
  }
  function hpTampil(hp) { return String(hp || '').replace(/^(\d{4})(\d{4})(\d+)$/, '$1-$2-$3'); }
  function hpWa(hp) { var n = normHp(hp); return n ? '62' + n.slice(1) : ''; }

  /** Leads yang masih menunggu sinyal, dibentuk seperti lead biasa. */
  function leadAntre() {
    return S.antre.filter(function (x) { return x.aksi === 'leadSimpan'; }).map(function (x) {
      return Object.assign({ tunda: true, galat: x.galat || '', baru: true }, x.isi.lead);
    });
  }
  function semuaLead() { return leadAntre().concat((S.leads && S.leads.daftar) || []); }

  /** Jumlah nomor HP berbeda untuk SPT + tanggal (+ toko). */
  function prospekLead(tgl, spt, toko) {
    var hp = {};
    semuaLead().forEach(function (l) { if (l.tgl === tgl && sm(l.spt, spt) && (!toko || sm(l.toko, toko))) hp[l.hp] = 1; });
    return Object.keys(hp).length;
  }
  function prospekOtomatis(tgl) { return !!(S.leads && S.leads.mulai && tgl >= S.leads.mulai); }

  function htmlLeads() {
    if (!S.pernahMuat) return '<div class="kartu kosong"><div class="putar" style="margin:0 auto 12px"></div>Mengambil data…</div>';
    var saya = S.user.nama, semua = semuaLead(), h = '';
    var hariIni = semua.filter(function (l) { return l.tgl === S.hariIni && (admin() || sm(l.spt, saya)); });
    var beliHari = hariIni.filter(function (l) { return l.status === 'Beli'; }).length;

    h += '<section class="kartu ld-atas"><div class="judul-baris"><h2>Hari ini</h2><span class="ket">' + esc(tglPendek(S.hariIni)) + '</span></div>' +
      '<div class="ld-angka"><b>' + hariIni.length + '</b><span>customer dicatat' + (admin() ? ' tim' : '') + (hariIni.length ? '<br>' + beliHari + ' beli, ' + (hariIni.length - beliHari) + ' belum beli' : '<br>Catat setiap customer yang datang, beli maupun belum.') + '</span></div>' +
      '<button class="tombol utama-btn penuh" data-a="leadBaru">' + IK.tambah + ' Catat customer</button></section>';

    // ---- Peringkat ----
    var rank = ((S.leads && S.leads.rank) || []).map(function (r) { return Object.assign({}, r); }), per = S.ld.per;
    var kunci = per === 'minggu' ? 'minggu' : per === 'hari' ? 'hari' : 'bulan';
    // leads yang masih menunggu sinyal ikut dihitung supaya angkanya langsung naik
    var awalMg = geser(S.hariIni, -((tgl(S.hariIni).getUTCDay() + 6) % 7));
    var sudahAda = {}; ((S.leads && S.leads.daftar) || []).forEach(function (l) { sudahAda[l.hp] = 1; });
    leadAntre().forEach(function (l) {
      if (sudahAda[l.hp]) return; sudahAda[l.hp] = 1;
      var r = rank.filter(function (x) { return sm(x.spt, l.spt); })[0]; if (!r) return;
      if (l.tgl.slice(0, 7) === S.hariIni.slice(0, 7)) r.bulan++;
      if (l.tgl === S.hariIni) r.hari++;
      if (l.tgl >= awalMg) r.minggu++;
    });
    rank.sort(function (a, b) { return b[kunci] - a[kunci] || b.total - a.total || String(a.spt).localeCompare(String(b.spt)); });
    var maks = Math.max.apply(null, rank.map(function (r) { return r[kunci]; }).concat([1]));
    h += '<section class="kartu"><div class="judul-baris"><h2>Peringkat leads</h2><span class="ket">nomor HP baru</span></div>' +
      '<div class="segmen kecil" role="tablist" style="margin-bottom:12px">' + [['hari', 'Hari ini'], ['minggu', 'Minggu ini'], ['bulan', 'Bulan ini']].map(function (p) {
        return '<button class="' + (kunci === p[0] ? 'aktif' : '') + '" data-a="ldPer" data-v="' + p[0] + '" role="tab" aria-selected="' + (kunci === p[0]) + '">' + p[1] + '</button>';
      }).join('') + '</div>';
    if (!rank.length) h += '<p class="ket">Belum ada data.</p>';
    else h += '<ol class="ld-rank">' + rank.map(function (r, i) {
      var nilai = r[kunci], sayaIni = sm(r.spt, saya);
      return '<li class="' + (sayaIni ? 'saya' : '') + '"><span class="no' + (i < 3 && nilai ? ' top' + (i + 1) : '') + '">' + (i + 1) + '</span>' +
        '<div class="nm"><b>' + esc(r.spt) + (sayaIni ? ' <small>(Anda)</small>' : '') + '</b><div class="bar"><i style="width:' + Math.round(nilai / maks * 100) + '%"></i></div></div>' +
        '<span class="nl"><b>' + nilai + '</b><small>' + (kunci === 'bulan' ? r.beli + ' beli' : 'leads') + '</small></span></li>';
    }).join('') + '</ol>';
    h += '<p class="ket" style="margin-top:10px">Nomor yang sudah pernah dicatat sebelumnya tidak dihitung dua kali.</p></section>';

    // ---- Daftar ----
    var f = S.ld, q = f.q.trim().toLowerCase();
    var daftar = semua.filter(function (l) {
      if (!admin() && !sm(l.spt, saya)) return false;
      if (f.status && l.status !== f.status) return false;
      if (q) { var t = [l.nama, l.hp, l.toko, l.spt, l.brand, l.tipe, l.cat].join(' ').toLowerCase(); if (t.indexOf(q) < 0 && String(l.hp).indexOf(q.replace(/[^0-9]/g, '') || '~') < 0) return false; }
      return true;
    });
    h += '<div class="tgl-grup"><span>' + (admin() ? 'Leads tim' : 'Leads saya') + ' (60 hari)</span><span>' + daftar.length + ' customer</span></div>';
    h += '<div class="cari">' + IK.cari + '<input class="masukan" type="search" data-i="ldCari" value="' + esc(f.q) + '" placeholder="Cari nama, nomor HP, toko' + (admin() ? ', SPT' : '') + '" aria-label="Cari leads"></div>';
    h += '<div class="chip-baris">' + [['', 'Semua'], ['Belum beli', 'Belum beli'], ['Beli', 'Sudah beli']].map(function (s) {
      return '<button class="chip kecil' + (f.status === s[0] ? ' aktif' : '') + '" data-a="ldStatus" data-v="' + s[0] + '">' + s[1] + '</button>';
    }).join('') + '</div>';
    h += '<div id="ld-daftar">' + htmlDaftarLead(daftar) + '</div>';
    return h;
  }

  var LD_TAMPIL = [];
  function htmlDaftarLead(daftar) {
    LD_TAMPIL = daftar.slice(0, S.ld.batas);
    if (!daftar.length) return '<div class="kartu kosong">' + IK.orang + '<b>Belum ada leads</b>Customer yang dicatat akan muncul di sini, lengkap dengan tombol WhatsApp untuk follow-up.</div>';
    var h = '', tglLalu = '';
    LD_TAMPIL.forEach(function (l, i) {
      if (l.tgl !== tglLalu) {
        if (tglLalu) h += '</div>';
        tglLalu = l.tgl;
        h += '<div class="tgl-grup"><span>' + esc(tglLabel(l.tgl)) + (l.tgl === S.hariIni ? ' (hari ini)' : '') + '</span><span>' + daftar.filter(function (x) { return x.tgl === l.tgl; }).length + '</span></div><div class="daftar">';
      }
      var minat = [l.brand && l.brand !== 'Belum tahu' ? l.brand : '', l.tipe, l.uk, l.budget].filter(Boolean).join(' · ');
      h += '<button class="item" data-a="ldRinci" data-n="' + i + '"><span class="n1">' + esc(l.nama) + '</span>' +
        '<span class="rp"><span class="lencana' + (l.status === 'Beli' ? ' beli' : '') + '">' + esc(l.status || 'Belum beli') + '</span></span>' +
        '<span class="n2">' + esc(hpTampil(l.hp)) + ' · ' + esc(l.toko) + (admin() ? ' · ' + esc(l.spt) : '') + '</span><span class="qt"></span>' +
        '<span class="n3">' + (minat ? '<span>' + esc(minat) + '</span>' : '') + (l.tunda ? '<span class="lencana tunda">' + (l.galat ? 'ditolak' : 'menunggu kirim') + '</span>' : '') + (!l.baru && !l.tunda ? '<span class="lencana">nomor lama</span>' : '') + '</span></button>';
    });
    h += '</div>';
    if (daftar.length > LD_TAMPIL.length) h += '<button class="tombol garis penuh" data-a="ldLagi">Tampilkan lagi</button>';
    return h;
  }
  function segarkanDaftarLead() {
    var el = document.getElementById('ld-daftar'); if (!el) { gambar(); return; }
    var saya = S.user.nama, f = S.ld, q = f.q.trim().toLowerCase();
    el.innerHTML = htmlDaftarLead(semuaLead().filter(function (l) {
      if (!admin() && !sm(l.spt, saya)) return false;
      if (f.status && l.status !== f.status) return false;
      if (q) { var t = [l.nama, l.hp, l.toko, l.spt, l.brand, l.tipe, l.cat].join(' ').toLowerCase(); if (t.indexOf(q) < 0 && String(l.hp).indexOf(q.replace(/[^0-9]/g, '') || '~') < 0) return false; }
      return true;
    }));
  }

  function bukaRinciLead(l) {
    LD_TRX = l;
    var wa = hpWa(l.hp);
    var baris = [['Nomor HP', hpTampil(l.hp)], ['Tanggal', tglPanjang(l.tgl)], ['Toko', l.toko], ['SPT', l.spt], ['Status', l.status || 'Belum beli'],
      ['Brand', l.brand], ['Produk / tipe', l.tipe], ['Ukuran', l.uk], ['Budget', l.budget], ['Catatan', l.cat]].filter(function (b) { return b[1]; });
    var sapa = 'Halo ' + l.nama + ', saya ' + l.spt + ' dari DAP di Dekoruma ' + l.toko + '. ';
    bukaLembar(kepalaLembar(l.nama) + '<div class="li"><div class="ld-rinci">' + baris.map(function (b) { return '<div><span>' + esc(b[0]) + '</span><b>' + esc(b[1]) + '</b></div>'; }).join('') + '</div>' +
      (l.tunda ? '<p class="ket">' + (l.galat ? 'Ditolak server: ' + esc(l.galat) : 'Belum terkirim. Akan dikirim otomatis saat ada sinyal.') + '</p>' : '') +
      (!l.baru && !l.tunda ? '<p class="ket">Nomor ini sudah pernah dicatat sebelumnya, jadi tidak dihitung lagi di peringkat.</p>' : '') + '</div>' +
      '<div class="lb">' + (l.status === 'Beli' && !l.tunda ? '<button class="tombol garis penuh" data-a="leadKeTrx" style="margin-bottom:10px">Catat transaksi customer ini</button>' : '') + (wa ? '<a class="tombol utama-btn penuh" href="https://wa.me/' + wa + '?text=' + encodeURIComponent(sapa) + '" target="_blank" rel="noopener">Chat WhatsApp</a>' : '') +
      '<div class="dua" style="margin-top:10px"><a class="tombol garis" href="tel:' + esc(l.hp) + '">Telepon</a><button class="tombol garis" data-a="ldSalinHp" data-hp="' + esc(l.hp) + '">Salin nomor</button></div></div>');
  }

  /* ---------- formulir leads ---------- */
  function tokoHariIniLead(spt) {
    var k = S.data.kunj.filter(function (x) { return x.tgl === S.hariIni && sm(x.spt, spt) && x.toko; });
    return k.length ? k[k.length - 1].toko : '';
  }
  function bukaFormLead(isiUlang) {
    if (!S.master) return;
    var spt = admin() ? (isiUlang && isiUlang.spt) || '' : S.user.nama;
    L = { tgl: (isiUlang && isiUlang.tgl) || S.hariIni, spt: spt, toko: (isiUlang && isiUlang.toko) || tokoHariIniLead(spt) || S.pref.dec || '',
      nama: '', hp: '', status: 'Belum beli', brand: '', tipe: '', uk: '', budget: '', cat: '', galat: {}, sibuk: false };
    bukaLembar('<div id="form-lead" style="display:contents"></div>', { penuh: true, kunci: true });
    gambarFormLead();
    setTimeout(function () { var e = document.getElementById('l-nama'); if (e) e.focus(); }, 120);
  }

  function gambarFormLead() {
    var el = document.getElementById('form-lead'); if (!el || !L) return;
    var m = S.master, g = L.galat, li = el.querySelector('.li'), gulir = li ? li.scrollTop : 0, kemarin = geser(S.hariIni, -1);
    function salah(k) { return g[k] ? ' salah' : ''; }
    function pesan(k) { return g[k] ? '<div class="galat">' + esc(g[k]) + '</div>' : ''; }
    function chips(aksi, daftar, nilai) { return '<div class="chip-bungkus">' + daftar.map(function (v) { return '<button class="chip kecil' + (sm(v, nilai) ? ' aktif' : '') + '" data-a="' + aksi + '" data-v="' + esc(v) + '">' + esc(v) + '</button>'; }).join('') + '</div>'; }
    var h = kepalaLembar('Catat customer', 'Batal') + '<div class="li">';
    h += '<p class="ket" style="margin-top:-4px">Minta izin customer dulu sebelum mencatat nomornya.</p>';
    h += '<div class="medan' + salah('nama') + '"><label for="l-nama">Nama customer</label><input class="masukan" id="l-nama" data-i="lTeks" data-f="nama" value="' + esc(L.nama) + '" maxlength="80" autocomplete="off" placeholder="Mis. Bu Rina">' + pesan('nama') + '</div>';
    h += '<div class="medan' + salah('hp') + '"><label for="l-hp">Nomor HP / WhatsApp</label><input class="masukan" id="l-hp" type="tel" inputmode="tel" data-i="lTeks" data-f="hp" value="' + esc(L.hp) + '" maxlength="20" autocomplete="off" placeholder="0812xxxxxxxx">' + pesan('hp') +
      '<div id="l-hp-info">' + htmlInfoHp() + '</div></div>';
    h += '<div class="medan"><div class="lbl">Status</div><div class="segmen">' + ['Belum beli', 'Beli'].map(function (s) { return '<button class="' + (L.status === s ? 'aktif' : '') + '" data-a="lStatus" data-v="' + s + '">' + s + '</button>'; }).join('') + '</div>' +
      (L.status === 'Beli' ? '<div class="ld-ingat">' + IK.awas + '<span>Leads <b>tidak</b> mencatat penjualan. Setelah disimpan, lanjut catat transaksinya (no. invoice + nilai order).</span></div>' : '') + '</div>';
    h += '<div class="medan' + salah('tgl') + '"><div class="lbl">Tanggal datang</div><div class="chip-bungkus"><button class="chip kecil' + (L.tgl === S.hariIni ? ' aktif' : '') + '" data-a="lTgl" data-v="' + S.hariIni + '">Hari ini</button><button class="chip kecil' + (L.tgl === kemarin ? ' aktif' : '') + '" data-a="lTgl" data-v="' + kemarin + '">Kemarin</button>' +
      '<input class="masukan" type="date" style="width:auto;flex:1;min-width:150px;height:34px;font-size:14px" data-i="lTglPilih" value="' + esc(L.tgl) + '" max="' + S.hariIni + '" aria-label="Pilih tanggal lain"></div>' + pesan('tgl') + '</div>';
    if (admin()) h += '<div class="medan' + salah('spt') + '"><label for="l-spt">Nama SPT</label><select class="masukan" id="l-spt" data-i="lSpt"><option value="">Pilih SPT</option>' + m.spt.map(function (s) { return '<option' + (sm(s, L.spt) ? ' selected' : '') + '>' + esc(s) + '</option>'; }).join('') + '</select>' + pesan('spt') + '</div>';
    h += '<div class="medan' + salah('toko') + '"><div class="lbl">Toko / DEC</div>' + chips('lToko', m.toko, L.toko) + pesan('toko') + '</div>';
    h += '<div class="tgl-grup" style="padding:4px 0 0"><span>Minat customer</span><span class="ket">opsional</span></div>';
    h += '<div class="medan"><div class="lbl">Brand</div>' + chips('lBrand', m.brand.concat(['Belum tahu']), L.brand) + '</div>';
    h += '<div class="medan"><label for="l-tipe">Produk / tipe</label><input class="masukan" id="l-tipe" data-i="lTeks" data-f="tipe" value="' + esc(L.tipe) + '" maxlength="80" placeholder="Mis. Savoia, Vantage"></div>';
    h += '<div class="medan"><div class="lbl">Ukuran</div>' + chips('lUk', UKURAN_LD, L.uk) + '</div>';
    h += '<div class="medan"><div class="lbl">Perkiraan budget</div>' + chips('lBudget', BUDGET_LD, L.budget) + '</div>';
    h += '<div class="medan"><label for="l-cat">Catatan follow-up</label><input class="masukan" id="l-cat" data-i="lTeks" data-f="cat" value="' + esc(L.cat) + '" maxlength="200" placeholder="Mis. datang lagi Sabtu dengan suami"></div></div>';
    h += '<div class="lb"><div class="dua"><button class="tombol garis" data-a="simpanLead" data-lagi="1"' + (L.sibuk ? ' disabled' : '') + '>Simpan + baru</button>' +
      '<button class="tombol utama-btn" data-a="simpanLead"' + (L.sibuk ? ' disabled' : '') + '>' + (L.sibuk ? '<span class="putar kecil putih"></span> Menyimpan…' : 'Simpan') + '</button></div></div>';
    el.innerHTML = h;
    var liBaru = el.querySelector('.li'); if (liBaru) liBaru.scrollTop = gulir;
  }

  /** Customer berstatus Beli: penjualannya dicatat terpisah lewat form transaksi. */
  var LD_TRX = null;
  function tawarTrx(l) {
    LD_TRX = l;
    bukaLembar(kepalaLembar('Catat transaksinya juga', 'Nanti') + '<div class="li"><p style="font-weight:700">' + esc(l.nama) + ' sudah beli.</p>' +
      '<p class="ket">Leads hanya menyimpan nama dan nomor HP. Supaya penjualannya masuk ke Invoice dan Riwayat, catat transaksinya dengan nomor invoice dan nilai order.</p></div>' +
      '<div class="lb"><button class="tombol utama-btn penuh" data-a="leadKeTrx">Catat transaksi sekarang</button></div>');
  }
  function bukaTrxDariLead(l) {
    tutupLembar(); bukaFormTrx(null); if (!F) return;
    F.tgl = l.tgl || F.tgl; F.spt = l.spt || F.spt; F.dec = l.toko || F.dec; F.cust = l.nama || '';
    gambarFormTrx();
  }

  function htmlInfoHp() {
    var n = normHp(L && L.hp); if (!n) return '';
    var ada = semuaLead().filter(function (x) { return x.hp === n; })[0];
    if (!ada) return '';
    return '<div class="ket">Nomor ini sudah pernah dicatat' + (admin() || sm(ada.spt, S.user.nama) ? ' (' + esc(ada.nama) + ', ' + esc(tglPendek(ada.tgl)) + ')' : '') + '. Tetap boleh disimpan, tapi tidak dihitung lagi di peringkat.</div>';
  }

  function simpanLead(lagi) {
    if (!L || L.sibuk) return;
    var g = {}, hp = normHp(L.hp);
    if (String(L.nama).trim().length < 2) g.nama = 'Isi nama customer.';
    if (!hp) g.hp = 'Nomor HP tidak valid. Contoh: 081234567890';
    if (!L.spt) g.spt = 'Pilih SPT.';
    if (!L.toko) g.toko = 'Pilih toko.';
    if (L.tgl > S.hariIni) g.tgl = 'Tanggal tidak boleh di masa depan.';
    else if (!admin() && L.tgl < geser(S.hariIni, -S.batasMundur)) g.tgl = 'Paling lama ' + S.batasMundur + ' hari ke belakang.';
    L.galat = g;
    if (Object.keys(g).length) { gambarFormLead(); toast('Masih ada yang perlu dilengkapi.', 'gagal'); return; }
    var lead = { id: 'a' + idBaru(), tgl: L.tgl, spt: L.spt, toko: L.toko, nama: String(L.nama).trim().replace(/\s+/g, ' '), hp: hp, status: L.status,
      brand: L.brand, tipe: String(L.tipe).trim(), uk: L.uk, budget: L.budget, cat: String(L.cat).trim() };
    var ulang = { tgl: L.tgl, spt: L.spt, toko: L.toko };
    S.pref.dec = L.toko; simpan(LS.pref, S.pref);
    L.sibuk = true; gambarFormLead();
    function selesai(pesan) {
      tutupLembar(); gambar(); toast(pesan);
      if (lead.status === 'Beli') tawarTrx(lead); else if (lagi) bukaFormLead(ulang);
    }
    api('leadSimpan', { lead: lead }).then(function (res) { terima(res); selesai('Customer ' + lead.nama + ' tersimpan.'); })
      .catch(function (e) {
        if (e.kode === 'SESI') { tanganiGalat(e); return; }
        if (galatJaringan(e) || e.kode === 'SIBUK') {
          S.antre.push({ aksi: 'leadSimpan', isi: { lead: lead }, waktu: Date.now() }); simpanAntre();
          selesai('Tidak ada sinyal. Leads tersimpan di HP dan dikirim otomatis nanti.'); return;
        }
        if (L) { L.sibuk = false; gambarFormLead(); }
        tanganiGalat(e);
      });
  }

  /* ==========================================================================
   * 9. AKUN
   * ======================================================================== */

  /* ==========================================================================
   * CEK HARGA — cari harga & SKU dari Master Pricing (tersimpan di HP,
   * jadi tetap bisa dibuka tanpa sinyal). Ketuk harga = salin jawaban untuk
   * customer; ketuk SKU = salin kode SKU.
   * ======================================================================== */
  var UKURAN_HG = ['100', '120', '160', '180', '200'];
  function tipeSingkat(t) { return t === 'Mattress Only' ? 'MO' : (t || ''); }
  function grupTipe(t) { return t === 'Mattress Only' || t === 'Full Set' ? t : 'Lainnya'; }
  function rpJt(n) { return n >= 1e6 ? 'Rp ' + koma1(n / 1e6) + ' jt' : rp(n); }

  // Tingkat kekerasan & keterangan dari nama lengkap produk (bila server mengirimnya).
  function rinciProduk(g) {
    if (!g.n) return { keras: '', fitur: '' };
    var potong = String(g.n).split(' - '), k = potong[0].match(/\[([^\]]+)\]/);
    return {
      keras: k ? k[1].trim() : '',
      fitur: potong.slice(1).join(' - ').replace(/\[[^\]]*\]/g, ' ').replace(/\s+/g, ' ').trim()
    };
  }
  function namaJawab(g) {
    var r = rinciProduk(g);
    return g.b + ' ' + g.s + (r.keras ? ' ' + r.keras : '') + (g.t ? ' (' + g.t + ')' : '');
  }
  function teksCariHarga(g) {
    if (!g._cari) {
      var r = rinciProduk(g);
      g._cari = [g.b, g.s, g.t, g.k, r.keras, r.fitur,
        /mattress only/i.test(g.t) ? 'mo' : '', /full set/i.test(g.t) ? 'fs fullset' : '',
        g.v.map(function (v) { return v[2] || ''; }).join(' ')].join(' ').toLowerCase();
    }
    return g._cari;
  }
  // "savoia 160 5jt" → kata [savoia], ukuran 160, budget 5 juta
  function uraiKueri(q) {
    var o = { kata: [], uk: '', maks: 0 };
    String(q || '').toLowerCase().split(/\s+/).filter(Boolean).forEach(function (w) {
      var m = w.match(/^(\d{2,3})(?:x\d{2,3})?$/);
      if (m && Number(m[1]) >= 80 && Number(m[1]) <= 220) { o.uk = m[1]; return; }
      m = w.match(/^<?(\d+(?:[.,]\d+)?)(?:jt|juta)$/);
      if (m) { o.maks = Math.round(Number(m[1].replace(',', '.')) * 1e6); return; }
      o.kata.push(w.replace(/^</, ''));
    });
    return o;
  }
  function hasilHarga() {
    var f = S.hg, k = uraiKueri(f.q), uk = f.uk || k.uk, maks = f.maks || k.maks;
    var produk = ((S.master && S.master.produk) || []).filter(function (g) {
      if (f.brand && !sm(g.b, f.brand)) return false;
      if (f.tipe && grupTipe(g.t) !== f.tipe) return false;
      if (k.kata.length) { var h = teksCariHarga(g); if (!k.kata.every(function (w) { return h.indexOf(w) >= 0; })) return false; }
      return true;
    });
    var baris = [];
    produk.forEach(function (g) {
      g.v.forEach(function (v, i) {
        var u = String(v[0] || '');
        if (uk && u.indexOf(uk + 'x') !== 0 && u !== uk) return;
        if (maks && v[1] > maks) return;
        baris.push({ g: g, v: v, i: i });
      });
    });
    var adaProduk = {};
    baris.forEach(function (b) { adaProduk[S.master.produk.indexOf(b.g)] = 1; });
    return { produk: produk.filter(function (g) { return adaProduk[S.master.produk.indexOf(g)]; }), baris: baris, uk: uk, maks: maks, datar: !!(uk || maks), adaKueri: !!(f.q.trim() || f.brand || f.tipe || uk || maks) };
  }

  function htmlHarga() {
    if (!S.master || !S.master.produk) return '<div class="kartu kosong"><div class="putar" style="margin:0 auto 12px"></div>Mengambil daftar harga…</div>';
    var f = S.hg, m = S.master;
    var h = '<div class="cari">' + IK.cari + '<input class="masukan" type="search" data-i="hgCari" value="' + esc(f.q) + '" autocomplete="off" enterkeyhint="search" placeholder="Nama, SKU, mis. savoia 160 5jt" aria-label="Cari produk atau SKU"></div>';
    h += '<div class="chip-baris">' + m.brand.map(function (b) {
      return '<button class="chip kecil' + (sm(f.brand, b) ? ' aktif' : '') + '" data-a="hgBrand" data-v="' + esc(b) + '" aria-pressed="' + sm(f.brand, b) + '"><span class="titik-seri" style="background:' + warnaBrand(b) + '"></span>' + esc(b) + '</button>';
    }).join('') + '<span class="pemisah" aria-hidden="true"></span>' + [['Mattress Only', 'Mattress Only'], ['Full Set', 'Full Set'], ['Lainnya', 'Headboard dll']].map(function (t) {
      return '<button class="chip kecil' + (f.tipe === t[0] ? ' aktif' : '') + '" data-a="hgTipe" data-v="' + t[0] + '" aria-pressed="' + (f.tipe === t[0]) + '">' + t[1] + '</button>';
    }).join('') + '</div>';
    h += '<div class="hg-saring"><div class="segmen hg-uk" role="group" aria-label="Ukuran">' + [''].concat(UKURAN_HG).map(function (u) {
      return '<button class="' + (f.uk === u ? 'aktif' : '') + '" data-a="hgUk" data-v="' + u + '">' + (u || 'Semua') + '</button>';
    }).join('') + '</div>' +
      '<div class="awalan hg-maks"><span>Maks Rp</span><input class="masukan" inputmode="numeric" autocomplete="off" data-i="hgMaks" value="' + (f.maks ? titik(f.maks) : '') + '" placeholder="Budget customer" aria-label="Budget maksimal"></div></div>';
    return h + '<div id="hg-hasil" style="display:grid;gap:12px">' + htmlHasilHarga() + '</div>';
  }

  function htmlHasilHarga() {
    var r = hasilHarga(), f = S.hg, m = S.master;
    var jumlahHarga = m.produk.reduce(function (a, g) { return a + g.v.length; }, 0);
    var sumber = m.sumberHarga && m.sumberHarga.length ? 'pricelist sheet ' + m.sumberHarga.join(', ') + ' (harga "lama" dari Master Pricing)' : 'sheet Master Pricing';
    var kaki = '<p class="ket hg-kaki">Sumber: ' + sumber + ', ' + m.produk.length + ' produk, ' + jumlahHarga + ' harga. Ketuk harga untuk menyalin jawaban ke customer, ketuk SKU untuk menyalin kodenya. <button class="tautan" data-a="segarPenuh">Perbarui harga</button></p>';
    if (!r.adaKueri) return htmlAwalHarga() + kaki;
    if (!r.baris.length) {
      return '<div class="kartu kosong">' + IK.harga + '<b>Tidak ada yang cocok</b>' +
        (r.maks ? 'Tidak ada harga di bawah ' + rp(r.maks) + (r.uk ? ' untuk ukuran ' + esc(r.uk) : '') + '. Coba naikkan budget atau ganti ukuran.' : 'Coba kata lain, mis. nama seri saja.') +
        '<br><button class="tombol pendek" data-a="hgReset">Hapus pencarian</button></div>' + kaki;
    }
    var hrg = r.baris.map(function (b) { return b.v[1]; });
    var ringkas = '<div class="ket hg-ringkas">' + (r.datar ? r.baris.length + ' pilihan harga' : r.produk.length + ' produk') +
      ', ' + rpJt(Math.min.apply(null, hrg)) + (hrg.length > 1 ? ' sampai ' + rpJt(Math.max.apply(null, hrg)) : '') +
      ' <button class="tautan" data-a="hgReset">Hapus filter</button></div>';
    return ringkas + (r.datar ? htmlHargaDatar(r) : htmlKartuHarga(r)) + kaki;
  }

  // Tanpa kata kunci: contoh pencarian + produk yang paling sering terjual
  function htmlAwalHarga() {
    var hit = {};
    S.data.trx.forEach(function (t) { (t.items || []).forEach(function (i) { var k = i.b + '|' + i.s + '|' + i.t; hit[k] = (hit[k] || 0) + i.q; }); });
    var laris = S.master.produk.filter(function (g) { return hit[g.b + '|' + g.s + '|' + g.t]; })
      .sort(function (a, b) { return hit[b.b + '|' + b.s + '|' + b.t] - hit[a.b + '|' + a.s + '|' + a.t]; }).slice(0, 8);
    var h = '<section class="kartu"><div class="judul-baris"><h2>Jawab pertanyaan harga lebih cepat</h2></div>' +
      '<p class="ket" style="margin-bottom:12px">Ketik nama seri, SKU, ukuran, atau budget. Bisa digabung, mis. <b>savoia 160</b> atau <b>160 5jt</b> untuk semua kasur 160x200 di bawah Rp 5 juta.</p>' +
      '<div class="chip-bungkus">' + ['savoia', 'amberstone 160', '160 5jt', 'latex', 'kids'].map(function (q) {
        return '<button class="chip kecil" data-a="hgContoh" data-q="' + q + '">' + IK.cari + esc(q) + '</button>';
      }).join('') + '</div></section>';
    if (laris.length) {
      h += '<section class="kartu"><div class="judul-baris"><h2>Paling sering terjual</h2><span class="ket">dari transaksi</span></div><div class="chip-bungkus">' + laris.map(function (g) {
        return '<button class="chip kecil" data-a="hgContoh" data-q="' + esc((g.s + ' ' + (g.t === 'Mattress Only' ? 'mo' : g.t === 'Full Set' ? 'fs' : '')).trim().toLowerCase()) + '"><span class="titik-seri" style="background:' + warnaBrand(g.b) + '"></span>' + esc(g.s) + (g.t ? ' <small>' + esc(tipeSingkat(g.t)) + '</small>' : '') + '</button>';
      }).join('') + '</div></section>';
    }
    return h;
  }

  // Harga utama + harga lama (Master Pricing) bila berbeda
  function htmlNilai(v, kelas) {
    var lama = v[3] ? '<small class="hg-lama">lama ' + rp(v[3]) + ' (' + (v[1] >= v[3] ? '+' : '−') + koma1(Math.abs(v[1] - v[3]) / v[3] * 100) + '%)</small>' : '';
    return '<span class="hg-nilai' + (kelas ? ' ' + kelas : '') + '"><b>' + rp(v[1]) + '</b>' + lama + '</span>';
  }
  function htmlSku(v) {
    return v[2] ? '<button class="hg-sku" data-a="hgSku" data-sku="' + esc(v[2]) + '" aria-label="Salin SKU ' + esc(v[2]) + '">' + esc(v[2]) + '</button>'
      : '<span class="hg-sku kosong">SKU belum diisi</span>';
  }

  // Per produk: semua ukuran dalam satu kartu
  function htmlKartuHarga(r) {
    var tampil = r.produk.slice(0, S.hg.batas);
    var h = tampil.map(function (g) {
      var p = S.master.produk.indexOf(g), d = rinciProduk(g);
      var ket = [g.b, g.k].concat(d.keras ? [d.keras] : []).filter(Boolean).map(esc).join(' · ');
      return '<section class="kartu hg-kartu"><div class="hg-kepala"><span class="titik-seri" style="background:' + warnaBrand(g.b) + '"></span><div>' +
        '<b>' + esc(g.s) + '</b>' + (g.t ? ' <span class="lencana">' + esc(tipeSingkat(g.t)) + '</span>' : '') +
        '<div class="ket">' + ket + '</div>' + (d.fitur ? '<div class="ket">' + esc(d.fitur) + '</div>' : '') + '</div></div>' +
        '<div class="hg-tabel">' + g.v.map(function (v, i) {
          return '<div class="hg-baris"><button class="hg-hrg" data-a="hgSalin" data-p="' + p + '" data-v="' + i + '"><span class="uk">' + esc(v[0] || 'Standar') + '</span>' + htmlNilai(v) + IK.salin + '</button>' + htmlSku(v) + '</div>';
        }).join('') + '</div>' +
        (g.v.length > 1 ? '<button class="tombol garis pendek penuh" data-a="hgSalinSemua" data-p="' + p + '">' + IK.salin + 'Salin semua ukuran</button>' : '') + '</section>';
    }).join('');
    if (r.produk.length > tampil.length) h += '<button class="tombol garis penuh" data-a="hgLagi">Tampilkan ' + Math.min(20, r.produk.length - tampil.length) + ' produk berikutnya</button>';
    return h;
  }

  // Ukuran atau budget dipilih: satu daftar, termurah di atas
  function htmlHargaDatar(r) {
    var urut = r.baris.slice().sort(function (a, b) { return a.v[1] - b.v[1]; });
    var tampil = urut.slice(0, S.hg.batas * 3);
    var h = '<div class="daftar">' + tampil.map(function (b) {
      var g = b.g, p = S.master.produk.indexOf(g), d = rinciProduk(g);
      return '<div class="hg-item"><button class="hg-hrg" data-a="hgSalin" data-p="' + p + '" data-v="' + b.i + '">' +
        '<span class="kiri"><span><span class="titik-seri" style="background:' + warnaBrand(g.b) + '"></span> <b>' + esc(g.s) + '</b>' + (g.t ? ' <span class="lencana">' + esc(tipeSingkat(g.t)) + '</span>' : '') + '</span>' +
        '<small>' + [g.b, b.v[0], d.keras].filter(Boolean).map(esc).join(' · ') + '</small></span>' +
        htmlNilai(b.v, 'kanan') + '</button>' + htmlSku(b.v) + '</div>';
    }).join('') + '</div>';
    if (urut.length > tampil.length) h += '<button class="tombol garis penuh" data-a="hgLagi">Tampilkan lebih banyak (' + (urut.length - tampil.length) + ' lagi)</button>';
    return h;
  }

  function segarkanHarga() { var el = document.getElementById('hg-hasil'); if (el) el.innerHTML = htmlHasilHarga(); }

  function salinTeks(teks, pesan) {
    function cadangan() {
      var t = document.createElement('textarea');
      t.value = teks; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.top = '-200px'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); t.setSelectionRange(0, teks.length);
      var ok = false; try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      t.remove();
      if (ok) toast(pesan); else window.prompt('Salin teks ini:', teks);
    }
    if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) navigator.clipboard.writeText(teks).then(function () { toast(pesan); }, cadangan);
    else cadangan();
  }

  function htmlAkun() {
    var u = S.user, h = '<section class="kartu profil"><div class="avatar">' + esc(u.nama.charAt(0).toUpperCase()) + '</div><div><b>' + esc(u.nama) + '</b><span class="ket">' + (admin() ? 'Supervisor, melihat dan mengubah semua data' : 'SPT, mencatat dan melihat data sendiri') + '</span></div></section>';
    if (S.antre.length) {
      h += '<div class="tgl-grup"><span>Belum terkirim</span><span>' + S.antre.length + ' data</span></div><div class="menu">' + S.antre.map(function (x, i) {
        var t = x.aksi === 'trxSimpan' ? x.isi.trx : x.aksi === 'leadSimpan' ? x.isi.lead : x.isi.kunj;
        return '<div class="baris"><div>' + (x.aksi === 'trxSimpan' ? esc(t.cust) + ', ' + rp(t.nilai) : x.aksi === 'leadSimpan' ? 'Leads ' + esc(t.nama) + ', ' + esc(t.hp) : 'Laporan ' + esc(t.spt) + ' ' + esc(tglPendek(t.tgl))) + '<small>' + (x.galat ? 'Ditolak: ' + esc(x.galat) : 'Menunggu sinyal') + '</small></div>' +
          '<button class="kanan merah" data-a="buangAntre" data-n="' + i + '">Hapus</button></div>';
      }).join('') + '<button data-a="kirimAntre"><span>Kirim sekarang</span><span class="kanan">' + (S.mengirim ? 'mengirim…' : '') + '</span></button></div>';
    }
    h += '<div class="menu"><button data-a="gantiPin"><span>Ganti PIN saya</span><span class="kanan">Ubah</span></button>';
    if (S.pasang) h += '<button data-a="pasang"><span>Pasang di layar utama<small>Buka seperti aplikasi biasa</small></span><span class="kanan">Pasang</span></button>';
    h += '<button data-a="segarPenuh"><span>Muat ulang produk dan pilihan<small>Setelah sheet harga (Serta, Florence, Kingkoil) atau Daftar Pilihan diubah</small></span><span class="kanan">Muat</span></button></div>';
    if (admin() && S.info) {
      h += '<div class="tgl-grup"><span>PIN tim SPT</span><span>' + S.info.spt.filter(function (s) { return S.info.siap[s]; }).length + ' dari ' + S.info.spt.length + ' aktif</span></div><div class="menu">' +
        S.info.spt.map(function (s) { return '<button data-a="aturPin" data-nama="' + esc(s) + '"><span>' + esc(s) + '<small>' + (S.info.siap[s] ? 'PIN aktif' : 'Belum bisa masuk') + '</small></span><span class="kanan">' + (S.info.siap[s] ? 'Ganti' : 'Buat PIN') + '</span></button>'; }).join('') +
        (S.demo ? '' : '<button data-a="bagikan"><span>Bagikan aplikasi ke tim<small>Salin tautan yang langsung terhubung</small></span><span class="kanan">Salin</span></button>') + '</div>' +
        '<p class="ket" style="padding:0 4px">SPT baru: tambahkan namanya di sheet Daftar Pilihan, muat ulang, lalu buatkan PIN di sini.</p>';
    }
    h += '<div class="menu"><button data-a="tanyaKeluar"><span class="merah">Keluar</span></button></div><p class="ket" style="text-align:center">DAP Sales Tracker versi ' + VERSI + '</p>';
    return h;
  }

  function lembarPin(judul, ket, medan, aksi, nama) {
    bukaLembar(kepalaLembar(judul, 'Batal') + '<div class="li"><p class="ket">' + ket + '</p>' + medan.map(function (m) {
      return '<div class="medan"><label for="' + m[0] + '">' + m[1] + '</label><input class="masukan" id="' + m[0] + '" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="8" placeholder="' + m[2] + '"></div>';
    }).join('') + '<div class="galat" id="pin-galat"></div></div><div class="lb"><button class="tombol utama-btn penuh" data-a="' + aksi + '"' + (nama ? ' data-nama="' + esc(nama) + '"' : '') + '>Simpan PIN</button></div>', { kunci: true });
    setTimeout(function () { var e = document.getElementById(medan[0][0]); if (e) e.focus(); }, 80);
  }

  /* ==========================================================================
   * PENANGAN KLIK ( data-a="..." ) DAN KETIKAN ( data-i="..." )
   * ======================================================================== */
  var A = {
    hubung: function () {
      var url = (document.getElementById('url').value || '').trim();
      if (!/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec$/.test(url)) { layarHubung('URL harus berbentuk https://script.google.com/macros/s/…/exec'); return; }
      S.api = url; S.info = null; app.innerHTML = '<div class="muat-awal"><div class="putar"></div><p>Menghubungi server…</p></div>';
      ambilInfo().then(function () { simpan(LS.api, url); layarMasuk(); }).catch(function (e) { S.api = ''; layarHubung(galatJaringan(e) ? 'Server tidak menjawab. Periksa sinyal dan URL-nya.' : e.message); });
    },
    pilihNama: function (el) { M.nama = el.dataset.nama; M.pin = ''; M.pesan = ''; layarMasuk(); },
    gantiNama: function () { M.nama = ''; M.pin = ''; M.pesan = ''; layarMasuk(); },
    tuts: function (el) {
      if (M.sibuk) return;
      if (el.dataset.n === 'x') M.pin = M.pin.slice(0, -1); else if (M.pin.length < 8) M.pin += el.dataset.n;
      M.pesan = ''; layarMasuk();
    },
    masuk: function () {
      if (M.sibuk || M.pin.length < 4) return;
      M.sibuk = true; layarMasuk();
      api('masuk', { nama: M.nama, pin: M.pin }).then(function (res) {
        S.token = res.token; S.user = res.pengguna; simpan(LS.token, S.token); simpan(LS.user, S.user);
        M = null; S.tab = 'beranda'; gambar(true); muat(false);
      }).catch(function (e) {
        M.sibuk = false; M.pin = ''; M.pesan = galatJaringan(e) ? 'Tidak ada sambungan. Coba lagi.' : e.message; layarMasuk();
      });
    },
    tab: function (el) { S.tab = el.dataset.tab; window.scrollTo(0, 0); gambar(true); },
    segar: function () { if (S.antre.length) kirimAntre(); muat(false); },
    segarPenuh: function () { muat(true).then(function () { toast('Produk dan pilihan sudah diperbarui.'); }); },
    kirimAntre: function () { S.antre.forEach(function (x) { delete x.galat; }); simpanAntre(); gambar(); kirimAntre(); },
    buangAntre: function (el) { S.antre.splice(Number(el.dataset.n), 1); simpanAntre(); gambar(); },
    batalAntre: function () { S.antre = S.antre.filter(function (x) { return !(x.aksi === 'trxSimpan' && x.isi.trx.id === RINCI.id); }); simpanAntre(); tutupLembar(); gambar(); toast('Data dibatalkan.'); },
    periode: function (el) {
      S.filter.periode = el.dataset.p;
      if (el.dataset.p === 'kustom' && !S.filter.dari) { S.filter.dari = geser(S.hariIni, -29); S.filter.sampai = S.hariIni; }
      gambar();
    },
    tren: function (el) { S.tren = el.dataset.t; gambar(); },
    dbSpt: function (el) { S.filter.spt = el.dataset.v; window.scrollTo(0, 0); gambar(true); },
    dbDec: function (el) { S.filter.dec = el.dataset.v; window.scrollTo(0, 0); gambar(true); },
    dbReset: function () { S.filter.spt = ''; S.filter.dec = ''; S.filter.brand = ''; gambar(true); },
    tutup: function () { tutupLembar(); },
    tutupTirai: function (el, ev) { if (ev.target === el) tutupLembar(); },
    tambah: function () { bukaFormTrx(null); },

    /* riwayat */
    rwBrand: function (el) { S.rw.brand = el.dataset.v; S.rw.batas = 40; gambar(); },
    rwKat: function (el) { S.rw.kat = el.dataset.v; S.rw.batas = 40; gambar(); },
    rwReset: function () { S.rw = { q: '', brand: '', kat: '', dari: '', sampai: '', batas: 40 }; gambar(); },
    rwLagi: function () { S.rw.batas += 40; segarkanDaftarRiwayat(); },
    rinci: function (el) { var t = RW_TAMPIL[Number(el.dataset.n)]; if (t) bukaRinci(t); },
    ubahTrx: function () { var t = RINCI; tutupLembar(); bukaFormTrx(t); },
    tanyaHapus: function () { tanyaHapus(); },
    hapusTrx: function (el) {
      var t = RINCI; el.disabled = true; el.innerHTML = '<span class="putar kecil"></span> Menghapus…';
      api('trxHapus', { ref: { id: t.id, row: t.row, fp: t.fp } }).then(function (res) { terima(res); tutupLembar(); gambar(); toast('Transaksi dihapus.'); })
        .catch(function (e) { el.disabled = false; el.textContent = 'Ya, hapus'; tanganiGalat(e); });
    },

    /* formulir transaksi */
    trxTgl: function (el) { F.tgl = el.dataset.v; delete F.galat.tgl; gambarFormTrx(); },
    trxDec: function (el) { F.dec = el.dataset.v; delete F.galat.dec; gambarFormTrx(); },
    pilihProduk: function (el) { F.pilih = Number(el.dataset.p); gambarFormTrx(); },
    batalPilih: function () { F.pilih = null; gambarFormTrx(); },
    pilihUkuran: function (el) {
      var g = S.master.produk[F.pilih], v = g.v[Number(el.dataset.v)];
      var ada = F.items.filter(function (i) { return i.b === g.b && i.s === g.s && i.t === g.t && i.u === v[0]; })[0];
      if (ada) ada.q += 1; else F.items.push({ b: g.b, s: g.s, t: g.t, u: v[0], sku: v[2] || '', q: 1, h: v[1] });
      F.pilih = null; F.cari = ''; delete F.galat.items;
      if (!F.nilaiManual) { F.nilai = totalItem(); delete F.galat.nilai; }
      gambarFormTrx();
    },
    qty: function (el) {
      var i = F.items[Number(el.dataset.n)]; i.q = Math.max(1, Math.min(999, i.q + Number(el.dataset.d)));
      if (!F.nilaiManual) F.nilai = totalItem();
      gambarFormTrx();
    },
    buangItem: function (el) { F.items.splice(Number(el.dataset.n), 1); if (!F.nilaiManual) F.nilai = totalItem(); gambarFormTrx(); },
    qtyBebas: function (el) { F.qty = Math.max(1, Math.min(999, (F.qty || 1) + Number(el.dataset.d))); gambarFormTrx(); },
    pakaiKatalog: function () { F.bebas = false; F.items = []; F.nilaiManual = true; gambarFormTrx(); },
    nilaiMaster: function () { F.nilai = totalItem(); F.nilaiManual = false; gambarFormTrx(); },
    simpanTrx: function () { simpanTrx(); },

    /* laporan harian */
    harianBaru: function () { bukaFormHarian(null); },
    harianUbah: function (el) {
      var k = S.data.kunj.filter(function (x) { return x.row === Number(el.dataset.row); })[0]; if (!k) return;
      if (!admin() && k.tgl < geser(S.hariIni, -S.batasMundur)) { toast('Laporan lebih dari ' + S.batasMundur + ' hari hanya bisa diubah supervisor.', 'gagal'); return; }
      bukaFormHarian(k);
    },
    hTgl: function (el) { H.tgl = el.dataset.v; gambarFormHarian(); },
    hAkt: function (el) { H.akt = el.dataset.v; delete H.galat.akt; gambarFormHarian(); },
    hToko: function (el) { H.toko = el.dataset.v; delete H.galat.toko; gambarFormHarian(); },
    hLangkah: function (el) { var f = el.dataset.f; H[f] = Math.max(0, Math.min(9999, (H[f] || 0) + Number(el.dataset.d))); gambarFormHarian(); },
    simpanHarian: function () { simpanHarian(); },
    leadBaru: function () { bukaFormLead(null); },
    ldPer: function (el) { S.ld.per = el.dataset.v; gambar(); },
    ldStatus: function (el) { S.ld.status = el.dataset.v; S.ld.batas = 40; gambar(); },
    ldLagi: function () { S.ld.batas += 40; segarkanDaftarLead(); },
    ldRinci: function (el) { var l = LD_TAMPIL[Number(el.dataset.n)]; if (l) bukaRinciLead(l); },
    ldSalinHp: function (el) { salinTeks(el.dataset.hp, 'Nomor ' + el.dataset.hp + ' disalin.'); },
    lStatus: function (el) { L.status = el.dataset.v; gambarFormLead(); },
    lTgl: function (el) { L.tgl = el.dataset.v; delete L.galat.tgl; gambarFormLead(); },
    lToko: function (el) { L.toko = el.dataset.v; delete L.galat.toko; gambarFormLead(); },
    lBrand: function (el) { L.brand = sm(L.brand, el.dataset.v) ? '' : el.dataset.v; gambarFormLead(); },
    lUk: function (el) { L.uk = L.uk === el.dataset.v ? '' : el.dataset.v; gambarFormLead(); },
    lBudget: function (el) { L.budget = L.budget === el.dataset.v ? '' : el.dataset.v; gambarFormLead(); },
    simpanLead: function (el) { simpanLead(!!el.dataset.lagi); },
    leadKeTrx: function () { if (LD_TRX) bukaTrxDariLead(LD_TRX); },
    hapusHarian: function (el) {
      if (el.dataset.yakin !== '1') { el.dataset.yakin = '1'; el.textContent = 'Tekan lagi untuk hapus'; return; }
      el.disabled = true;
      api('harianHapus', { ref: H.ref }).then(function (res) { terima(res); tutupLembar(); gambar(); toast('Laporan dihapus.'); }).catch(function (e) { el.disabled = false; tanganiGalat(e); });
    },

    /* akun */
    gantiPin: function () { lembarPin('Ganti PIN', admin() ? 'PIN supervisor 6 sampai 8 angka.' : 'PIN 4 sampai 8 angka. Jangan dibagikan.', [['pin-lama', 'PIN sekarang', '••••'], ['pin-baru', 'PIN baru', '••••']], 'kirimGantiPin'); },
    kirimGantiPin: function (el) {
      var lama = document.getElementById('pin-lama').value, baru = document.getElementById('pin-baru').value, g = document.getElementById('pin-galat');
      if (!new RegExp(admin() ? '^\\d{6,8}$' : '^\\d{4,8}$').test(baru)) { g.textContent = admin() ? 'PIN baru harus 6 sampai 8 angka.' : 'PIN baru harus 4 sampai 8 angka.'; return; }
      el.disabled = true;
      api('pinGanti', { pinLama: lama, pinBaru: baru }).then(function (res) { S.token = res.token; simpan(LS.token, S.token); tutupLembar(); toast('PIN diganti.'); })
        .catch(function (e) { el.disabled = false; g.textContent = galatJaringan(e) ? 'Tidak ada sambungan.' : e.message; });
    },
    aturPin: function (el) { lembarPin('PIN untuk ' + el.dataset.nama, 'Buat PIN 4 sampai 8 angka, lalu beri tahu ' + esc(el.dataset.nama) + ' secara langsung. PIN lama otomatis tidak berlaku.', [['pin-spt', 'PIN baru', '••••']], 'kirimAturPin', el.dataset.nama); },
    kirimAturPin: function (el) {
      var pin = document.getElementById('pin-spt').value, g = document.getElementById('pin-galat');
      if (!/^\d{4,8}$/.test(pin)) { g.textContent = 'PIN harus 4 sampai 8 angka.'; return; }
      el.disabled = true;
      api('pinAtur', { nama: el.dataset.nama, pin: pin }).then(function (res) { S.info = res.info; tutupLembar(); gambar(); toast('PIN ' + el.dataset.nama + ' tersimpan.'); })
        .catch(function (e) { el.disabled = false; g.textContent = galatJaringan(e) ? 'Tidak ada sambungan.' : e.message; });
    },
    bagikan: function () {
      var url = location.origin + location.pathname + '#api=' + encodeURIComponent(S.api);
      var selesai = function () { toast('Tautan disalin. Kirim ke tim lewat WhatsApp.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(selesai, function () { window.prompt('Salin tautan ini:', url); });
      else window.prompt('Salin tautan ini:', url);
    },
    pasang: function () { if (S.pasang) { S.pasang.prompt(); S.pasang = null; gambar(); } },
    tanyaKeluar: function () {
      bukaLembar(kepalaLembar('Keluar dari aplikasi?', 'Batal') + '<div class="li"><div class="tegas"><p>' + (S.antre.length ? S.antre.length + ' data yang belum terkirim tetap disimpan di HP ini dan dikirim setelah Anda masuk lagi.' : 'Anda perlu memasukkan PIN lagi untuk masuk.') + '</p></div></div>' +
        '<div class="lb"><div class="dua"><button class="tombol garis" data-a="tutup">Batal</button><button class="tombol bahaya" data-a="keluar">Keluar</button></div></div>');
    },
    keluar: function () { keluar(true); },
    /* cek harga */
    hgBrand: function (el) { S.hg.brand = sm(S.hg.brand, el.dataset.v) ? '' : el.dataset.v; S.hg.batas = 20; gambar(); },
    hgTipe: function (el) { S.hg.tipe = S.hg.tipe === el.dataset.v ? '' : el.dataset.v; S.hg.batas = 20; gambar(); },
    hgUk: function (el) { S.hg.uk = S.hg.uk === el.dataset.v ? '' : el.dataset.v; S.hg.batas = 20; gambar(); },
    hgContoh: function (el) { S.hg.q = el.dataset.q; S.hg.batas = 20; gambar(); },
    hgReset: function () { S.hg = { q: '', brand: '', tipe: '', uk: '', maks: 0, batas: 20 }; gambar(); },
    hgLagi: function () { S.hg.batas += 20; segarkanHarga(); },
    hgSalin: function (el) {
      var g = S.master.produk[Number(el.dataset.p)], v = g.v[Number(el.dataset.v)];
      salinTeks(namaJawab(g) + ', ukuran ' + (v[0] || 'standar') + ': ' + rp(v[1]), 'Harga ' + g.s + ' ' + (v[0] || '') + ' disalin. Tempel di chat customer.');
    },
    hgSalinSemua: function (el) {
      var g = S.master.produk[Number(el.dataset.p)];
      salinTeks(namaJawab(g) + '\n' + g.v.map(function (v) { return '- ' + (v[0] || 'Standar') + ': ' + rp(v[1]); }).join('\n'), 'Semua ukuran ' + g.s + ' disalin.');
    },
    hgSku: function (el) { salinTeks(el.dataset.sku, 'SKU ' + el.dataset.sku + ' disalin.'); }
  };

  var I = {
    filter: function (el) { S.filter[el.dataset.f] = el.value; gambar(); },
    filterTgl: function (el) { S.filter[el.dataset.f] = el.value; if (S.filter.dari && S.filter.sampai) gambar(); },
    rwCari: function (el) { S.rw.q = el.value; S.rw.batas = 40; segarkanDaftarRiwayat(); },
    hgCari: function (el) { S.hg.q = el.value; S.hg.batas = 20; segarkanHarga(); },
    hgMaks: function (el) { S.hg.maks = angkaSaja(el.value); el.value = S.hg.maks ? titik(S.hg.maks) : ''; S.hg.batas = 20; segarkanHarga(); },
    rwTgl: function (el) { S.rw[el.dataset.f] = el.value; S.rw.batas = 40; segarkanDaftarRiwayat(); },
    trxTeks: function (el) { F[el.dataset.f] = el.value; if (F.galat[el.dataset.f]) { delete F.galat[el.dataset.f]; el.closest('.medan').classList.remove('salah'); } },
    trxSpt: function (el) { F.spt = el.value; delete F.galat.spt; var t = tokoHariIni(F.spt); if (t && !F.ref) F.dec = t; gambarFormTrx(); },
    trxTglPilih: function (el) { if (el.value) { F.tgl = el.value; delete F.galat.tgl; gambarFormTrx(); } },
    trxCari: function (el) { F.cari = el.value; var h = document.getElementById('hasil'); if (h) h.innerHTML = htmlHasilCari(); },
    trxNilai: function (el) {
      F.nilai = angkaSaja(el.value); F.nilaiManual = true; el.value = F.nilai ? titik(F.nilai) : '';
      var t = document.getElementById('f-total'); if (t) t.textContent = rp(F.nilai);
      if (F.galat.nilai && F.nilai > 0) { delete F.galat.nilai; el.closest('.medan').classList.remove('salah'); }
    },
    trxReal: function (el) { var d = String(el.value).replace(/[^0-9]/g, ''); F.real = d === '' ? null : Number(d); el.value = d === '' ? '' : titik(F.real); },
    ldCari: function (el) { S.ld.q = el.value; S.ld.batas = 40; segarkanDaftarLead(); },
    lTeks: function (el) {
      if (!L) return;
      L[el.dataset.f] = el.value;
      if (L.galat[el.dataset.f]) { delete L.galat[el.dataset.f]; el.closest('.medan').classList.remove('salah'); var gl = el.closest('.medan').querySelector('.galat'); if (gl) gl.remove(); }
      if (el.dataset.f === 'hp') { var info = document.getElementById('l-hp-info'); if (info) info.innerHTML = htmlInfoHp(); }
    },
    lTglPilih: function (el) { if (L && el.value) { L.tgl = el.value; delete L.galat.tgl; gambarFormLead(); } },
    lSpt: function (el) { if (!L) return; L.spt = el.value; delete L.galat.spt; var t = tokoHariIniLead(L.spt); if (t) L.toko = t; gambarFormLead(); },
    hTeks: function (el) { H[el.dataset.f] = el.value; if (H.galat[el.dataset.f]) delete H.galat[el.dataset.f]; },
    hTglPilih: function (el) { if (el.value) { H.tgl = el.value; gambarFormHarian(); } },
    hAngka: function (el) { var d = String(el.value).replace(/[^0-9]/g, ''); H[el.dataset.f] = d === '' ? null : Math.min(9999, Number(d)); el.value = d === '' ? '' : H[el.dataset.f]; }
  };

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-a]'); if (!el || el.disabled) return;
    var f = A[el.dataset.a]; if (f) f(el, ev);
  });
  function ketik(ev) { var el = ev.target.closest('[data-i]'); if (!el) return; var f = I[el.dataset.i]; if (f) f(el, ev); }
  document.addEventListener('input', ketik);
  document.addEventListener('change', function (ev) { if (ev.target.tagName === 'SELECT' || ev.target.type === 'date' || ev.target.type === 'time') ketik(ev); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === 'Escape' && akarLembar.innerHTML) tutupLembar();
    if (M && M.nama && !S.user) { if (/^\d$/.test(ev.key)) A.tuts({ dataset: { n: ev.key } }); else if (ev.key === 'Backspace') A.tuts({ dataset: { n: 'x' } }); else if (ev.key === 'Enter') A.masuk(); }
  });

  /* ---------- keterangan grafik saat disentuh ---------- */
  function tampilTip(el) {
    var bagian = el.dataset.tip.split('|'), kotak = el.getBoundingClientRect();
    elTip.innerHTML = '<b>' + esc(bagian[0]) + '</b>' + bagian.slice(1).map(esc).join('<br>');
    elTip.hidden = false;
    var x = Math.max(110, Math.min(window.innerWidth - 110, kotak.left + kotak.width / 2));
    elTip.style.left = x + 'px'; elTip.style.top = Math.max(70, kotak.top + (el.tagName === 'rect' ? 24 : 0)) + 'px';
  }
  document.addEventListener('pointerover', function (ev) { var el = ev.target.closest && ev.target.closest('[data-tip]'); if (el) tampilTip(el); else elTip.hidden = true; });
  document.addEventListener('pointerdown', function (ev) { var el = ev.target.closest && ev.target.closest('[data-tip]'); if (el) tampilTip(el); else elTip.hidden = true; });
  window.addEventListener('scroll', function () { elTip.hidden = true; }, { passive: true });

  window.addEventListener('online', function () { kirimAntre(); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden && S.user && S.token) { kirimAntre(); if (Date.now() - (S.terakhirMuat || 0) > 120000) muat(false); } });
  window.addEventListener('beforeinstallprompt', function (ev) { ev.preventDefault(); S.pasang = ev; if (S.user && S.tab === 'akun') gambar(); });

  /* ==========================================================================
   * MULAI
   * ======================================================================== */
  function mulai() {
    S.antre = ambil(LS.antre, []); S.pref = Object.assign(S.pref, ambil(LS.pref, {}));
    var q = new URLSearchParams(location.search), hash = location.hash.match(/api=([^&]+)/);
    if (q.has('demo') && window.DEMO_API) {
      S.demo = true; S.api = 'demo'; S.antre = [];
      ambilInfo().then(layarMasuk); layarMasuk(); return;
    }
    if (hash) { try { simpan(LS.api, decodeURIComponent(hash[1])); } catch (e) { /* abaikan */ } history.replaceState(null, '', location.pathname + location.search); }
    S.api = (window.APP_CONFIG && window.APP_CONFIG.API_URL) || ambil(LS.api, '');
    if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { /* tetap jalan tanpa mode luring */ });
    if (!S.api) { layarHubung(); return; }

    S.token = ambil(LS.token, ''); S.user = ambil(LS.user, null);
    if (S.token && S.user) {
      var c = ambil(LS.cache, null);
      if (c && c.nama === S.user.nama && c.data) {            // tampilkan data terakhir dulu, lalu perbarui
        S.data = c.data; S.master = c.master; S.info = c.info; S.hariIni = isoLokal(new Date());
        S.batasMundur = c.batasMundur; S.sptBolehUbah = c.sptBolehUbah; S.leads = c.leads || null; S.target = c.target || []; S.pernahMuat = true;
      }
      gambar(true); muat(false);
    } else {
      layarMasuk();
      ambilInfo().then(layarMasuk).catch(function (e) { layarHubung(galatJaringan(e) ? 'Tidak bisa menghubungi server. Periksa sinyal atau URL.' : e.message); });
    }
  }
  var muatAsli = muat;
  muat = function (segar) { S.terakhirMuat = Date.now(); return muatAsli(segar); };

  if (new URLSearchParams(location.search).has('demo') && !window.DEMO_API) {
    var s = document.createElement('script'); s.src = 'demo.js'; s.onload = mulai; s.onerror = mulai; document.head.appendChild(s);
  } else mulai();
})();
