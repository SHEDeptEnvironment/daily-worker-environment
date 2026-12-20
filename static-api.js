// Menggantikan endpoint server (/api/weather, /api/geocode) agar berjalan di GitHub Pages.
// Permintaan diteruskan ke Google Apps Script (kunci Google Maps disimpan aman di Script Properties).
(function () {
  const orig = window.fetch.bind(window);
  window.fetch = async function (input, init) {
    const u = typeof input === 'string' ? input : (input && input.url) || '';
    const m = u.match(/^\/?api\/(weather|geocode)\?(.*)$/);
    const API = (window.CONFIG || {}).API_URL || '';
    if (!m || !/^https?:/.test(API)) return orig(input, init);
    try {
      const code = localStorage.getItem('dw_code') || '';
      const r = await orig(API + '?action=' + m[1] + '&' + m[2] + '&code=' + encodeURIComponent(code));
      const j = await r.json();
      const st = j._status || (j.error ? 502 : 200);
      delete j._status;
      return new Response(JSON.stringify(j), { status: st, headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response(JSON.stringify({ error: { status: 'NETWORK_ERROR', message: 'Gagal menghubungi layanan cuaca.' } }), { status: 502, headers: { 'Content-Type': 'application/json' } });
    }
  };
})();
