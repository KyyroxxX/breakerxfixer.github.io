// comprobar.js  -  node comprobar.js "bxf{...}"
const T = [111,109,127,92,28,99,71,20,63,65,108,51,74,104,42,56,33,200,202,243,218,169,225,264,223,168,207,276,190,194];
function ok(s) {
  if (s.length !== T.length) return false;
  for (let i = 0; i < s.length; i++) {
    if (((s.charCodeAt(i) ^ ((i * 7 + 13) & 0xff)) + i) !== T[i]) return false;
  }
  return true;
}
const intento = process.argv[2] || "";
console.log(ok(intento) ? "Correcto" : "No");
