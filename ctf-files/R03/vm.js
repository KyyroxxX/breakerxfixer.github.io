// vm.js  -  node vm.js "bxf{...}"
// Instrucciones (opcode, argumento):
//   1 LOAD i   r = codigo del caracter i de la entrada
//   2 XOR k    r = r ^ k
//   3 ADD k    r = (r + k) & 255
//   4 CMP k    si r != k, falla
//   5 END      acierto
const PROG = [1,0,2,66,3,9,4,41,1,1,2,153,3,9,4,234,1,2,2,46,3,9,4,81,1,3,2,65,3,9,4,67,1,4,2,159,3,9,4,242,1,5,2,34,3,9,4,88,1,6,2,89,3,9,4,15,1,7,2,175,3,9,4,212,1,8,2,66,3,9,4,122,1,9,2,153,3,9,4,207,1,10,2,46,3,9,4,77,1,11,2,65,3,9,4,61,1,12,2,159,3,9,4,178,1,13,2,34,3,9,4,96,1,14,2,89,3,9,4,115,1,15,2,175,3,9,4,228,1,16,2,66,3,9,4,122,1,17,2,153,3,9,4,207,1,18,2,46,3,9,4,101,1,19,2,65,3,9,4,123,1,20,2,159,3,9,4,242,1,21,2,34,3,9,4,26,1,22,2,89,3,9,4,52,1,23,2,175,3,9,4,228,1,24,2,66,3,9,4,124,1,25,2,153,3,9,4,6,1,26,2,46,3,9,4,35,1,27,2,65,3,9,4,69,5,0];
function run(input) {
  let r = 0;
  for (let pc = 0; pc < PROG.length; pc += 2) {
    const op = PROG[pc], a = PROG[pc + 1];
    if (op === 1) r = input.charCodeAt(a) || 0;
    else if (op === 2) r ^= a;
    else if (op === 3) r = (r + a) & 255;
    else if (op === 4) { if (r !== a) return false; }
    else if (op === 5) return input.length === 28;
  }
  return false;
}
console.log(run(process.argv[2] || "") ? "Correcto" : "No");
