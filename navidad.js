/* NOVASTREAM · EDICIÓN NAVIDAD
   Se apaga sola el 6 de enero de 2027 a las 11:59 pm (Perú).
   Para quitarla antes: borra las líneas de navidad.css y navidad.js en los HTML. */
(function () {
  "use strict";
  if (Date.now() >= Date.UTC(2027, 0, 7, 5)) return;

  var ARBOL = '<svg viewBox="0 0 64 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><rect x="27" y="66" width="10" height="11" rx="2" fill="#7a4a2b"/><path d="M32 38 60 68Q32 76 4 68Z" fill="#12553a"/><path d="M32 24 54 52Q32 59 10 52Z" fill="#17704a"/><path d="M32 11 47 35Q32 40 17 35Z" fill="#1f8c5c"/><path d="M20 35Q34 43 45 32M15 52Q36 62 50 47M10 67Q36 76 55 62" stroke="#ffd166" stroke-width="1.4" fill="none" stroke-linecap="round"/><circle cx="27" cy="30" r="2.6" fill="#ff4d5e"/><circle cx="38" cy="45" r="2.6" fill="#5cc8ff"/><circle cx="23" cy="48" r="2.6" fill="#ffd166"/><circle cx="44" cy="62" r="2.6" fill="#ff4d5e"/><circle cx="20" cy="64" r="2.6" fill="#5cc8ff"/><circle cx="32" cy="66" r="2.6" fill="#ffd166"/><path d="m32 2 2.600 5.8 6.300.6-4.700 4.200 1.400 6.200L32 15.600l-5.600 3.200 1.400-6.200-4.700-4.200 6.300-.6z" fill="#ffd166"/></svg>';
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
  capa("xmGuirnalda", movil ? 12 : 32);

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

  document.querySelectorAll("#nsBooting, #npLoader .npLoaderBox, .nvaBootingBox").forEach(function (caja) {
    caja.appendChild(crear("xmSaludo", ARBOL + "Felices fiestas"));
  });
})();
