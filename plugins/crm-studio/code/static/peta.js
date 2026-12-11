// peta.js — Leaflet di /peta CRM Studio (vonis Patria 5 Des 2026).
// Data dari /api/peta.geojson (sama dengan query hal_peta()).
// SVG di #peta-fallback adalah tampilan awal dan tetap tampil bila
// Leaflet gagal dimuat, data gagal diambil, atau tile OSM tak terjangkau.
(() => {
  var WARNA = { cold: "#007cf7", warm: "#ff9412", hot: "#800000", blokir: "#444444" };
  var petaEl = document.getElementById("peta-leaflet");
  var fbEl = document.getElementById("peta-fallback");
  var catatanEl = document.getElementById("peta-fallback-catatan");
  function esc(s) {
    return String(s == null ? "" : s).replace(
      /[&<>"']/g,
      (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
    );
  }
  function tampilFallback(pesan) {
    if (petaEl) {
      petaEl.style.display = "none";
    }
    if (fbEl) {
      fbEl.style.display = "";
    }
    if (pesan && catatanEl) {
      catatanEl.textContent = pesan;
    }
  }
  // Leaflet gagal dimuat (mis. berkas statis tak terjangkau) -> fallback tetap tampil.
  if (typeof L === "undefined") {
    return;
  }
  fetch("/api/peta.geojson", { credentials: "same-origin" })
    .then((r) => {
      if (!r.ok) {
        throw new Error("geojson " + r.status);
      }
      return r.json();
    })
    .then((gj) => {
      var feats = (gj && gj.features) || [];
      if (!feats.length) {
        return;
      } // tanpa data -> fallback SVG (sudah berisi pesan)
      if (petaEl) {
        petaEl.style.display = "";
      }
      var map = L.map("peta-leaflet");
      var tileOk = false;
      var tileGagal = 0;
      var tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      });
      tiles.on("tileerror", () => {
        tileGagal += 1;
        if (tileGagal >= 5 && !tileOk) {
          tampilFallback("Tile peta tidak terjangkau — menampilkan peta titik (fallback).");
        }
      });
      tiles.on("tileload", () => {
        tileOk = true;
      });
      tiles.addTo(map);
      // Cluster (vonis Patria 5 Des 2026 ~15:49 WIB): warna cluster
      // mengikuti legend funnel, BUKAN warna default MarkerCluster
      // berdasarkan jumlah isi (hijau/kuning/orange). Warna cluster =
      // funnel MAYORITAS isinya; seri diputus oleh funnel terpanas
      // (hot > warm > cold > blokir), supaya lead yang butuh
      // follow-up duluan tetap terlihat. Angka isi tetap putih tebal.
      function warnaCluster(cluster) {
        var hitung = { cold: 0, warm: 0, hot: 0, blokir: 0 };
        cluster.getAllChildMarkers().forEach((m) => {
          var k = (m.options && m.options.kategori) || "cold";
          if (hitung[k] === undefined) {
            hitung[k] = 0;
          }
          hitung[k] += 1;
        });
        var urutan = ["hot", "warm", "cold", "blokir"];
        var pilih = "cold",
          terbanyak = 0;
        urutan.forEach((k) => {
          if ((hitung[k] || 0) > terbanyak) {
            terbanyak = hitung[k];
            pilih = k;
          }
        });
        return WARNA[pilih] || "#444444";
      }
      function ikonCluster(cluster) {
        var warna = warnaCluster(cluster);
        var n = cluster.getChildCount();
        return L.divIcon({
          html:
            '<div style="background:' +
            warna +
            ";color:#fff;width:40px;height:40px;" +
            "border-radius:50%;display:flex;align-items:center;justify-content:center;" +
            "font-weight:700;font-size:14px;border:2px solid #fff;" +
            'box-shadow:0 1px 4px rgba(0,0,0,0.4);">' +
            n +
            "</div>",
          className: "marker-cluster-funnel",
          iconSize: [40, 40],
        });
      }
      var kelompok =
        typeof L.markerClusterGroup === "function"
          ? L.markerClusterGroup({ showCoverageOnHover: false, maxClusterRadius: 60, iconCreateFunction: ikonCluster })
          : L.layerGroup();
      var bounds = [];
      feats.forEach((f) => {
        var p = f.properties || {};
        var c = (f.geometry || {}).coordinates || [];
        if (c.length < 2) {
          return;
        }
        var warna = WARNA[p.kategori] || "#444444";
        var m = L.circleMarker([c[1], c[0]], {
          radius: 7,
          color: warna,
          weight: 2,
          fillColor: warna,
          fillOpacity: 0.9,
          kategori: p.kategori,
        });
        var ket = esc(p.nama || "Lead") + " — " + esc(p.kota || "") + " (" + esc(p.kategori || "") + ")";
        m.bindPopup(
          "<strong>" +
            esc(p.nama || "Lead") +
            "</strong><br>" +
            esc(p.kota || "") +
            " (" +
            esc(p.kategori || "") +
            ")<br>" +
            '<a href="/leads/' +
            encodeURIComponent(p.id) +
            '">Buka lead &rarr;</a>',
        );
        m.bindTooltip(ket);
        kelompok.addLayer(m);
        bounds.push([c[1], c[0]]);
      });
      map.addLayer(kelompok);
      if (bounds.length) {
        map.fitBounds(bounds, { padding: [20, 20] });
      }
      if (fbEl) {
        fbEl.style.display = "none";
      }
    })
    .catch(() => {
      /* data gagal diambil -> fallback tetap tampil */
    });
})();
