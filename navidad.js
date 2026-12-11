/* NOVASTREAM · EDICIÓN NAVIDAD
   Se apaga sola el 6 de enero de 2027 a las 11:59 pm (Perú).
   Para quitarla antes: borra las líneas de navidad.css y navidad.js en los HTML. */
(function () {
  "use strict";
  if (Date.now() >= Date.UTC(2027, 0, 7, 5)) return;

  var ARBOL = '<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="27" y="66" width="10" height="11" rx="2" fill="#7a4a2b"/><path d="M32 38 60 68Q32 76 4 68Z" fill="#12553a"/><path d="M32 24 54 52Q32 59 10 52Z" fill="#17704a"/><path d="M32 11 47 35Q32 40 17 35Z" fill="#1f8c5c"/><path d="M20 35Q34 43 45 32M15 52Q36 62 50 47M10 67Q36 76 55 62" stroke="#ffd166" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="27" cy="30" r="2.6" fill="#ff4d5e"/><circle cx="38" cy="45" r="2.6" fill="#5cc8ff"/><circle cx="23" cy="48" r="2.6" fill="#ffd166"/><circle cx="44" cy="62" r="2.6" fill="#ff4d5e"/><circle cx="20" cy="64" r="2.6" fill="#5cc8ff"/><circle cx="32" cy="66" r="2.6" fill="#ffd166"/><path d="m32 2 2.600 5.8 6.300.6-4.700 4.200 1.400 6.200L32 15.600l-5.600 3.200 1.400-6.200-4.700-4.200 6.300-.6z" fill="#ffd166"/></svg>';
  var ESCENA = '<svg class="xmEscena" viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><defs><radialGradient id="xmHalo"><stop offset="0" stop-color="#ffd98a" stop-opacity=".28"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient><linearGradient id="xmPino" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2fae74"/><stop offset=".55" stop-color="#14704a"/><stop offset="1" stop-color="#083823"/></linearGradient><linearGradient id="xmOro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4"/><stop offset="1" stop-color="#e3a82f"/></linearGradient></defs><circle cx="100" cy="94" r="98" fill="url(#xmHalo)"/><ellipse cx="100" cy="180" rx="82" ry="10" fill="#dce8f8" opacity=".16"/><ellipse cx="100" cy="178" rx="56" ry="6" fill="#eef5ff" opacity=".3"/><path d="M92 152h16l2 24H90z" fill="#6b4226"/><path d="M100 94 C115 123.7 136 148.1 160 160 Q151.4 169 142.9 160 Q134.3 169 125.7 160 Q117.1 169 108.6 160 Q100 169 91.4 160 Q82.9 169 74.3 160 Q65.7 169 57.1 160 Q48.6 169 40 160 C64 148.1 85 123.7 100 94Z" fill="url(#xmPino)"/><path d="M100 68 C112.2 95 129.4 117.2 149 128 Q140.8 137 132.7 128 Q124.5 137 116.3 128 Q108.2 137 100 128 Q91.8 137 83.7 128 Q75.5 137 67.3 128 Q59.2 137 51 128 C70.6 117.2 87.8 95 100 68Z" fill="url(#xmPino)"/><path d="M100 44 C109.5 67.4 122.8 86.6 138 96 Q130.4 105 122.8 96 Q115.2 105 107.6 96 Q100 105 92.4 96 Q84.8 105 77.2 96 Q69.6 105 62 96 C77.2 86.6 90.5 67.4 100 44Z" fill="url(#xmPino)"/><path d="M100 26 C106.5 44 115.6 58.8 126 66 Q119.5 75 113 66 Q106.5 75 100 66 Q93.5 75 87 66 Q80.5 75 74 66 C84.4 58.8 93.5 44 100 26Z" fill="url(#xmPino)"/><path d="M80 60Q102 74 120 56" stroke="url(#xmOro)" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/><path d="M69 90Q104 110 134 82" stroke="url(#xmOro)" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/><path d="M56 122Q102 148 146 112" stroke="url(#xmOro)" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/><path d="M50 154Q100 174 144 148" stroke="url(#xmOro)" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".85"/><circle cx="92" cy="50" r="4" fill="#e5394f"/><circle cx="90.6" cy="48.6" r="1.1" fill="#fff" opacity=".75"/><circle cx="112" cy="79" r="5" fill="#f2c14e"/><circle cx="110.2" cy="77.2" r="1.4" fill="#fff" opacity=".75"/><circle cx="80" cy="84" r="4" fill="#4fb7ee"/><circle cx="78.6" cy="82.6" r="1.1" fill="#fff" opacity=".75"/><circle cx="98" cy="114" r="5.5" fill="#e5394f"/><circle cx="96.1" cy="112.1" r="1.5" fill="#fff" opacity=".75"/><circle cx="127" cy="113" r="4.5" fill="#4fb7ee"/><circle cx="125.4" cy="111.4" r="1.3" fill="#fff" opacity=".75"/><circle cx="70" cy="126" r="5" fill="#f2c14e"/><circle cx="68.2" cy="124.2" r="1.4" fill="#fff" opacity=".75"/><circle cx="116" cy="146" r="5.5" fill="#e5394f"/><circle cx="114.1" cy="144.1" r="1.5" fill="#fff" opacity=".75"/><circle cx="81" cy="150" r="4.5" fill="#4fb7ee"/><circle cx="79.4" cy="148.4" r="1.3" fill="#fff" opacity=".75"/><g class="xmL1"><circle cx="88" cy="64" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="88" cy="64" r="2" fill="#fff6d5"/><circle cx="79" cy="98" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="79" cy="98" r="2" fill="#fff6d5"/><circle cx="122" cy="94" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="122" cy="94" r="2" fill="#fff6d5"/><circle cx="92" cy="139" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="92" cy="139" r="2" fill="#fff6d5"/><circle cx="134" cy="125" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="134" cy="125" r="2" fill="#fff6d5"/><circle cx="99" cy="166" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="99" cy="166" r="2" fill="#fff6d5"/></g><g class="xmL2"><circle cx="106" cy="66" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="106" cy="66" r="2" fill="#fff6d5"/><circle cx="100" cy="101" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="100" cy="101" r="2" fill="#fff6d5"/><circle cx="68" cy="134" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="68" cy="134" r="2" fill="#fff6d5"/><circle cx="111" cy="139" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="111" cy="139" r="2" fill="#fff6d5"/><circle cx="66" cy="160" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="66" cy="160" r="2" fill="#fff6d5"/><circle cx="130" cy="158" r="5" fill="#ffe9a8" opacity=".25"/><circle cx="130" cy="158" r="2" fill="#fff6d5"/></g><circle class="xmL2" cx="100" cy="24" r="20" fill="url(#xmHalo)"/><path d="M100 10L103.4 19.3L113.3 19.7L105.5 25.8L108.2 35.3L100 29.8L91.8 35.3L94.5 25.8L86.7 19.7L96.6 19.3Z" fill="url(#xmOro)"/><rect x="36" y="159" width="24" height="19" rx="2" fill="#c4263d"/><rect x="34" y="155" width="28" height="6" rx="1.5" fill="#c4263d"/><path d="M48 155v23" stroke="#ffe3a1" stroke-width="4"/><path d="M48 154c-12-12-13 3 0 0c13 3 12-12 0 0z" fill="none" stroke="#ffe3a1" stroke-width="2.4" stroke-linejoin="round"/><rect x="138" y="163" width="22" height="16" rx="2" fill="#e3a82f"/><rect x="136" y="159" width="26" height="6" rx="1.5" fill="#e3a82f"/><path d="M149 159v20" stroke="#8f1830" stroke-width="4"/><path d="M149 158c-12-12-13 3 0 0c13 3 12-12 0 0z" fill="none" stroke="#8f1830" stroke-width="2.4" stroke-linejoin="round"/><rect x="58" y="167" width="17" height="13" rx="2" fill="#2a6fb0"/><rect x="56" y="163" width="21" height="6" rx="1.5" fill="#2a6fb0"/><path d="M66.5 163v17" stroke="#e8f3ff" stroke-width="4"/><path d="M66.5 162c-12-12-13 3 0 0c13 3 12-12 0 0z" fill="none" stroke="#e8f3ff" stroke-width="2.4" stroke-linejoin="round"/><path class="xmL1" d="M36 46q0 6 6 6q-6 0 -6 6q0 -6 -6 -6q6 0 6 -6z" fill="#fff2c2"/><path class="xmL2" d="M166 65q0 5 5 5q-5 0 -5 5q0 -5 -5 -5q5 0 5 -5z" fill="#fff2c2"/><path class="xmL2" d="M30 108q0 4 4 4q-4 0 -4 4q0 -4 -4 -4q4 0 4 -4z" fill="#fff2c2"/><path class="xmL1" d="M172 122q0 6 6 6q-6 0 -6 6q0 -6 -6 -6q6 0 6 -6z" fill="#fff2c2"/><path class="xmL1" d="M150 26q0 4 4 4q-4 0 -4 4q0 -4 -4 -4q4 0 4 -4z" fill="#fff2c2"/></svg>';
  var movil = window.matchMedia("(max-width:760px)").matches;
  var panel = !!document.querySelector("#nvaBooting, .npOverlayMovil");

  function crear(clase, html) {
    var e = document.createElement("div");
    e.className = clase;
    e.setAttribute("aria-hidden", "true");
    if (html) e.innerHTML = html;
    return e;
  }

  function capa(clase, cantidad, preparar) {
    var c = crear(clase);
    for (var n = 0; n < cantidad; n++) {
      var i = document.createElement("i");
      if (preparar) preparar(i);
      c.appendChild(i);
    }
    document.body.appendChild(c);
  }

  document.body.classList.add("xmas");
  capa(panel ? "xmGuirnalda xmPanel" : "xmGuirnalda", movil ? 12 : 32);

  /* En admin y proveedor solo va la guirnalda, para que sigan ligeros */
  if (!panel) {
    capa("xmNieve", movil ? 12 : 22, function (i) {
      var t = 4 + Math.random() * 6;
      i.style.width = i.style.height = t + "px";
      i.style.left = Math.random() * 100 + "%";
      i.style.opacity = 0.3 + Math.random() * 0.5;
      i.style.animationDuration = 10 + Math.random() * 10 + "s";
      i.style.animationDelay = -Math.random() * 18 + "s";
    });
  }

  var banner = document.querySelector(".nsBanner");
  if (banner) {
    var franja = crear("xmFranja", ARBOL +
      "<div><strong>Felices fiestas</strong><span>NovaStream te desea una Navidad llena de buen entretenimiento.</span></div>");
    franja.removeAttribute("aria-hidden");
    banner.parentNode.insertBefore(franja, banner);

    [["14px", "26px", "#e5394f", "#6e0f20"], ["52px", "48px", "#f2c14e", "#8a5a0a"]].forEach(function (d) {
      var e = crear("xmEsfera");
      e.style.right = d[0];
      e.style.setProperty("--h", d[1]);
      e.style.setProperty("--c", d[2]);
      e.style.setProperty("--s", d[3]);
      banner.appendChild(e);
    });
  }

  document.querySelectorAll("#nsBooting, #naBooting, #rgBooting, #npLoader .npLoaderBox, .nvaBootingBox").forEach(function (caja) {
    var cabecera = crear("xmCarga", ESCENA +
      '<div class="xmTitulo">Felices fiestas</div><div class="xmMarca">NOVASTREAM</div>');
    caja.insertBefore(cabecera, caja.firstChild);
    caja.classList.add("xmPantalla");
    /* El panel de proveedor y el admin ya tienen su barra de avance */
    if (!panel) caja.appendChild(crear("xmBarra"));
  });
})();
