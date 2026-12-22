// comprobar2.js  -  node comprobar2.js "bxf{...}"
const T = [57,248,195,177,151,36,75,1,247,156,175,158,36,99,80,232,221,227,135,105,11,25];
function ok(s){ if(s.length!==T.length) return false; for(let i=0;i<s.length;i++){ if((s.charCodeAt(i) ^ ((i*37+91)&255)) !== T[i]) return false; } return true; }
console.log(ok(process.argv[2]||"") ? "Correcto" : "No");
