/* NOVASTREAM · EDICIÓN NAVIDAD
   Se apaga sola el 6 de enero de 2027 a las 11:59 pm (Perú).
   Para quitarla antes: borra las líneas de navidad.css y navidad.js en los HTML. */
(function () {
  "use strict";
  if (Date.now() >= Date.UTC(2027, 0, 7, 5)) return;

  function capa(clase, cantidad, preparar) {
    var c = document.createElement("div");
    c.className = clase;
    c.setAttribute("aria-hidden", "true");
    for (var n = 0; n < cantidad; n++) {
      var i = document.createElement("i");
      if (preparar) preparar(i);
      c.appendChild(i);
    }
    document.body.appendChild(c);
  }

  var movil = window.matchMedia("(max-width:760px)").matches;
  document.body.classList.add("xmas");
  capa("xmLuces", movil ? 14 : 36);

  /* En admin y proveedor no hay nieve, para que se sientan ligeros */
  if (!document.querySelector("#nvaBooting, .npOverlayMovil")) {
    capa("xmNieve", movil ? 14 : 28, function (i) {
      var t = 3 + Math.random() * 4;
      i.style.width = i.style.height = t + "px";
      i.style.left = Math.random() * 100 + "%";
      i.style.opacity = 0.35 + Math.random() * 0.45;
      i.style.animationDuration = 7 + Math.random() * 8 + "s";
      i.style.animationDelay = -Math.random() * 12 + "s";
    });
  }

  document.querySelectorAll("#nsBooting, #npLoader .npLoaderBox, .nvaBootingBox").forEach(function (caja) {
    var s = document.createElement("div");
    s.className = "xmSaludo";
    s.textContent = "🎄 ¡Felices fiestas! 🎁";
    caja.appendChild(s);
  });
})();
