/*
 * Catálogo de retos CTF.
 *
 * Cada reto es autocontenido: trae sus archivos en /ctf-files/<ID>/ y se
 * resuelve en tu propio equipo o en la terminal de la web. La flag tiene
 * siempre la forma bxf{...} y se valida en el servidor (función submit_flag
 * de Supabase), que guarda solo su hash.
 *
 *   brief  enunciado completo [es, en]
 *   hints  pistas, de menos a más explícitas [[es, en], …]
 *
 * Los archivos se generan con un script aparte y cada reto se ha resuelto
 * partiendo solo de su archivo antes de publicarlo.
 */
(function () {
    const F = '/ctf-files/';
    const POINTS = { Easy: 50, Medium: 100, Hard: 200 };

    const RAW = [
        // ---------- Cripto ----------
        { id: 'C01', cat: 'Crypto', diff: 'Easy', tags: ['base64'], files: ['mensaje.txt'],
          t: ['Capas de cebolla', 'Onion layers'],
          d: ['Un mensaje que alguien «protegió» codificándolo varias veces.', 'A message someone "protected" by encoding it several times.'],
          brief: ['Hemos interceptado mensaje.txt. No está cifrado: está codificado, y más de una vez. Deshaz las capas hasta que aparezca la flag.', 'We intercepted mensaje.txt. It is not encrypted: it is encoded, more than once. Peel the layers until the flag shows up.'],
          hints: [['Letras, números y a veces un = al final: es Base64.', 'Letters, digits and sometimes a trailing =: that is Base64.'], ['base64 -d deshace una capa. Repite hasta que el resultado se pueda leer.', 'base64 -d undoes one layer. Repeat until the result is readable.']] },
        { id: 'C02', cat: 'Crypto', diff: 'Easy', tags: ['César', 'sustitución'], files: ['interceptado.txt'],
          t: ['El turno de noche', 'The night shift'],
          d: ['Un parte de turno cifrado con el método más viejo del mundo.', 'A shift report encrypted with the oldest method in the world.'],
          brief: ['interceptado.txt es un parte del turno de noche. Cada letra se ha cambiado por otra que está unas posiciones más adelante en el abecedario; los números y los símbolos no se han tocado. Descífralo: la flag está dentro.', 'interceptado.txt is a night shift report. Each letter was swapped for one a few positions further in the alphabet; digits and symbols are untouched. Decrypt it: the flag is inside.'],
          hints: [['Es un cifrado César: solo hay 25 desplazamientos posibles.', 'It is a Caesar cipher: only 25 shifts are possible.'], ['La flag empieza por bxf{. Busca en el texto tres letras seguidas de { y calcula cuánto se han movido.', 'The flag starts with bxf{. Find three letters followed by { and work out how far they moved.']] },
        { id: 'C03', cat: 'Crypto', diff: 'Medium', tags: ['XOR', 'hex'], files: ['cifrado.hex'],
          t: ['Un solo byte', 'A single byte'],
          d: ['Un registro cifrado con XOR y una clave de un byte.', 'A record encrypted with XOR and a one-byte key.'],
          brief: ['cifrado.hex contiene un texto en hexadecimal. Cada byte del original se combinó con XOR con el mismo byte secreto. Encuentra ese byte y recupera el mensaje.', 'cifrado.hex holds text in hexadecimal. Each original byte was XORed with the same secret byte. Find that byte and recover the message.'],
          hints: [['Con una clave de un byte solo hay 256 posibilidades: pruébalas todas.', 'A one-byte key has only 256 possibilities: try them all.'], ['Quédate con el resultado que contenga bxf{.', 'Keep the result containing bxf{.']] },
        { id: 'C04', cat: 'Crypto', diff: 'Medium', tags: ['Vigenère', 'texto conocido'], files: ['vigenere.txt'],
          t: ['La palabra clave', 'The keyword'],
          d: ['Un Vigenère cuya clave se delata sola.', 'A Vigenère whose key gives itself away.'],
          brief: ['vigenere.txt está cifrado con Vigenère: solo cambian las letras, y la clave avanza una posición con cada letra. Sabes algo del texto original: en algún punto pone bxf{. Con eso puedes sacar parte de la clave y deducir el resto.', 'vigenere.txt is encrypted with Vigenère: only letters change, and the key advances one position per letter. You know something about the plaintext: somewhere it says bxf{. That reveals part of the key; deduce the rest.'],
          hints: [['Resta a las tres letras cifradas que van antes de { las letras b, x y f: salen tres letras de la clave.', 'Subtract b, x and f from the three ciphertext letters before {: you get three key letters.'], ['La clave es una palabra de 6 letras que cualquiera que use Linux conoce.', 'The key is a 6-letter word every Linux user knows.']] },
        { id: 'C05', cat: 'Crypto', diff: 'Hard', tags: ['RSA', 'factorización'], files: ['rsa.txt'],
          t: ['Primos pequeños', 'Small primes'],
          d: ['RSA de juguete: el módulo es demasiado pequeño.', 'Toy RSA: the modulus is far too small.'],
          brief: ['rsa.txt trae una clave pública RSA (n y e) y un mensaje cifrado por bloques de 6 bytes. La seguridad de RSA depende de que nadie pueda factorizar n, y este n es diminuto. Factorízalo, calcula la clave privada y descifra los bloques en orden.', 'rsa.txt has an RSA public key (n and e) and a message encrypted in 6-byte blocks. RSA is safe only while nobody can factor n, and this n is tiny. Factor it, compute the private key and decrypt the blocks in order.'],
          hints: [['n tiene unos 20 dígitos: se factoriza en segundos por fuerza bruta o con cualquier herramienta de factorización.', 'n has about 20 digits: it factors in seconds by brute force or with any factoring tool.'], ['Con p y q: phi = (p-1)(q-1) y d es el inverso de e módulo phi.', 'With p and q: phi = (p-1)(q-1) and d is the inverse of e modulo phi.'], ['Cada bloque descifrado es un número: pásalo a hexadecimal y de ahí a texto.', 'Each decrypted block is a number: turn it into hex and then into text.']] },
        { id: 'C06', cat: 'Crypto', diff: 'Medium', tags: ['hash', 'diccionario'], files: ['hash.txt', 'diccionario.txt'],
          t: ['La contraseña del operador', 'The operator\'s password'],
          d: ['Un hash MD5 y una lista de palabras: una de ellas es la contraseña.', 'An MD5 hash and a word list: one of them is the password.'],
          brief: ['hash.txt guarda el hash MD5 de una contraseña. No se puede invertir, pero sí comprobar: calcula el hash de cada palabra de diccionario.txt hasta que uno coincida. La flag es bxf{contraseña}.', 'hash.txt stores the MD5 hash of a password. It cannot be reversed, but it can be checked: hash each word in diccionario.txt until one matches. The flag is bxf{password}.'],
          hints: [['Cuidado con el salto de línea: el hash es de la palabra sola.', 'Mind the newline: the hash is of the bare word.'], ['Un bucle que lea el diccionario línea a línea y compare con el hash lo resuelve.', 'A loop reading the dictionary line by line and comparing with the hash solves it.']] },

        // ---------- Forense ----------
        { id: 'F01', cat: 'Forensics', diff: 'Easy', tags: ['strings'], files: ['firmware.bin'],
          t: ['Algo legible en el ruido', 'Something readable in the noise'],
          d: ['Un binario lleno de basura con un texto dentro.', 'A binary full of garbage with a text inside.'],
          brief: ['firmware.bin son 48 KB de bytes sin sentido. En medio hay una cadena de texto normal y corriente. Encuéntrala.', 'firmware.bin is 48 KB of meaningless bytes. Somewhere in the middle sits a plain text string. Find it.'],
          hints: [['strings saca las cadenas legibles de un binario.', 'strings extracts readable strings from a binary.'], ['Filtra con grep bxf.', 'Filter with grep bxf.']] },
        { id: 'F02', cat: 'Forensics', diff: 'Easy', tags: ['hexdump', 'gzip'], files: ['volcado.hex'],
          t: ['Del volcado al archivo', 'From dump to file'],
          d: ['Solo queda el volcado hexadecimal de un archivo.', 'Only the hex dump of a file is left.'],
          brief: ['Del servidor antiguo solo se conserva volcado.hex, la salida de un volcado hexadecimal. Reconstruye el archivo original a partir de él, averigua de qué tipo es y léelo.', 'All that remains of the old server is volcado.hex, the output of a hex dump. Rebuild the original file from it, find out its type and read it.'],
          hints: [['xxd -r convierte un volcado de xxd de nuevo en binario.', 'xxd -r turns an xxd dump back into binary.'], ['Los primeros bytes, 1f 8b, son la firma de gzip.', 'The first bytes, 1f 8b, are the gzip signature.']] },
        { id: 'F03', cat: 'Forensics', diff: 'Medium', tags: ['formatos', 'capas'], files: ['paquete'],
          t: ['Muñecas rusas', 'Russian dolls'],
          d: ['Un archivo dentro de otro, dentro de otro, dentro de otro.', 'A file inside another, inside another, inside another.'],
          brief: ['El archivo paquete no tiene extensión y no es lo que parece. Dentro hay otro archivo en otro formato, y dentro de ese, otro. Identifica cada capa y ábrela hasta llegar al fondo.', 'The file paquete has no extension and is not what it seems. Inside is another file in another format, and inside that one, another. Identify each layer and open it until you reach the bottom.'],
          hints: [['file te dice qué es cada capa. Si no lo tienes, mira los primeros bytes.', 'file tells you what each layer is. Without it, look at the first bytes.'], ['Vas a encontrar Base64, gzip, tar y hexadecimal, alguno más de una vez.', 'You will meet Base64, gzip, tar and hex, some more than once.']] },
        { id: 'F04', cat: 'Forensics', diff: 'Medium', tags: ['logs', 'análisis'], files: ['access.log'],
          t: ['Lo que cuentan los registros', 'What the logs tell'],
          d: ['Entre 2600 visitas normales, un cliente se comporta distinto.', 'Among 2600 normal visits, one client behaves differently.'],
          brief: ['access.log es el registro de un servidor web. Casi todo es tráfico normal, pero un cliente hace unas pocas peticiones distintas a las demás, y cada una lleva un trozo de un mensaje en la dirección. Encuentra a ese cliente, junta los trozos en orden y lee el mensaje.', 'access.log is a web server log. Nearly all of it is normal traffic, but one client makes a few requests unlike the rest, each carrying a piece of a message in the address. Find that client, join the pieces in order and read the message.'],
          hints: [['Fíjate en el programa cliente (lo último de cada línea): uno no es un navegador.', 'Look at the client program (the last thing on each line): one is not a browser.'], ['Cada una de esas peticiones lleva un parámetro con unos pocos caracteres hexadecimales.', 'Each of those requests carries a parameter with a few hex characters.'], ['Júntalos en orden de aparición y pásalos de hexadecimal a texto.', 'Join them in order of appearance and turn hex into text.']] },
        { id: 'F05', cat: 'Forensics', diff: 'Medium', tags: ['git', 'historial'], files: ['repo.tar.gz'],
          t: ['Git no olvida', 'Git never forgets'],
          d: ['Alguien subió un secreto a un repositorio y luego lo «borró».', 'Someone committed a secret to a repository and then "deleted" it.'],
          brief: ['repo.tar.gz es un repositorio git. Un commit dice «ups, quito el .env». El archivo ya no está en la carpeta, pero un repositorio guarda todo lo que alguna vez contuvo. Recupera lo que había en ese archivo.', 'repo.tar.gz is a git repository. One commit says "ups, quito el .env". The file is no longer in the folder, but a repository keeps everything it ever held. Recover what was in that file.'],
          hints: [['git log enseña la historia.', 'git log shows the history.'], ['git log -p enseña además qué cambió en cada commit.', 'git log -p also shows what changed in each commit.']] },

        // ---------- Reversing ----------
        { id: 'R01', cat: 'Rev', diff: 'Easy', tags: ['bash', 'lectura de código'], files: ['verificador.sh'],
          t: ['El verificador', 'The verifier'],
          d: ['Un script que pide una clave y no enseña a las claras cómo la comprueba.', 'A script that asks for a key and does not plainly show how it checks it.'],
          brief: ['verificador.sh pide una clave y dice si es correcta, pero su código viene codificado. No lo ejecutes a ciegas: decodifícalo, lee lo que hace de verdad y saca la clave. Esa clave es la flag.', 'verificador.sh asks for a key and says whether it is right, but its code comes encoded. Do not run it blindly: decode it, read what it really does and extract the key. That key is the flag.'],
          hints: [['El script decodifica su propio código antes de ejecutarlo: haz tú los mismos pasos, pero imprimiendo en vez de ejecutar.', 'The script decodes its own code before running it: do the same steps yourself, but print instead of executing.'], ['Dentro hay una lista de números: cada uno es una letra con un pequeño desplazamiento, y el orden está invertido.', 'Inside is a list of numbers: each is a letter with a small offset, and the order is reversed.']] },
        { id: 'R02', cat: 'Rev', diff: 'Medium', tags: ['javascript', 'invertir'], files: ['comprobar.js'],
          t: ['Leer al revés', 'Reading backwards'],
          d: ['Un comprobador que transforma tu entrada y la compara con una tabla.', 'A checker that transforms your input and compares it with a table.'],
          brief: ['comprobar.js recibe un texto y responde Correcto o No. No guarda la flag: guarda una tabla de números y una operación que convierte cada carácter en uno de ellos. Invierte la operación para sacar el texto que da Correcto.', 'comprobar.js takes a text and answers Correcto or No. It does not store the flag: it stores a table of numbers and an operation that turns each character into one of them. Invert the operation to get the text that yields Correcto.'],
          hints: [['Lee la condición del bucle: es una ecuación con una incógnita, el carácter.', 'Read the loop condition: it is an equation with one unknown, the character.'], ['XOR se deshace con el mismo XOR, y la suma, restando.', 'XOR undoes itself with the same XOR, and addition with subtraction.']] },
        { id: 'R03', cat: 'Rev', diff: 'Hard', tags: ['máquina virtual', 'bytecode'], files: ['vm.js'],
          t: ['Máquina de juguete', 'Toy machine'],
          d: ['La comprobación está escrita en el lenguaje de una máquina inventada.', 'The check is written in the language of a made-up machine.'],
          brief: ['vm.js es un pequeño intérprete con cinco instrucciones y un programa escrito para él. El programa comprueba tu entrada carácter a carácter. Entiende qué hace cada instrucción, sigue el programa y deduce la única entrada que lo supera.', 'vm.js is a tiny interpreter with five instructions and a program written for it. The program checks your input one character at a time. Understand each instruction, follow the program and work out the only input that passes.'],
          hints: [['El programa repite el mismo patrón de cuatro instrucciones por cada carácter.', 'The program repeats the same four-instruction pattern per character.'], ['De cada grupo sabes el resultado esperado y las operaciones: deshazlas en orden inverso.', 'For each group you know the expected result and the operations: undo them in reverse order.']] },

        // ---------- Programación ----------
        { id: 'P01', cat: 'Programming', diff: 'Easy', tags: ['automatizar'], files: ['numeros.txt'],
          t: ['Sumar con reglas', 'Sum with rules'],
          d: ['Veinte mil números y una cuenta que no vas a hacer a mano.', 'Twenty thousand numbers and a sum you will not do by hand.'],
          brief: ['numeros.txt tiene 20 000 enteros, uno por línea. Suma todos los que sean múltiplos de 7 y, al resultado, réstale la cantidad de números negativos que hay en el archivo. La flag es bxf{resultado}.', 'numeros.txt has 20,000 integers, one per line. Add up all the multiples of 7 and subtract from that the count of negative numbers in the file. The flag is bxf{result}.'],
          hints: [['Con awk sale en una línea; con cualquier lenguaje, en cinco.', 'One line of awk; five in any language.'], ['Ojo: los negativos también pueden ser múltiplos de 7, y el 0 lo es.', 'Careful: negatives can be multiples of 7 too, and so is 0.']] },
        { id: 'P02', cat: 'Programming', diff: 'Medium', tags: ['codificaciones', 'automatizar'], files: ['lineas.txt'],
          t: ['Cada línea, un formato', 'One format per line'],
          d: ['Cientos de líneas, cada una codificada de una forma distinta y desordenadas.', 'Hundreds of lines, each encoded differently and shuffled.'],
          brief: ['Cada línea de lineas.txt empieza por el nombre de una codificación (hex, b64, rot13 o rev, que es el texto del revés) y sigue con un dato codificado así. Al decodificarlo sale una posición y un carácter, por ejemplo 0042:e. Decodifica todas las líneas, ordénalas por posición y junta los caracteres: el mensaje contiene la flag.', 'Each line of lineas.txt starts with the name of an encoding (hex, b64, rot13 or rev, meaning reversed text) followed by data encoded that way. Decoding yields a position and a character, for example 0042:e. Decode every line, sort by position and join the characters: the message contains the flag.'],
          hints: [['Escribe una función por codificación y elige según la primera palabra de la línea.', 'Write one function per encoding and choose by the first word of the line.'], ['El carácter puede ser un espacio: no lo pierdas al partir la línea.', 'The character may be a space: do not lose it when splitting the line.']] }
    ];

    window.BXF_CTF_ALL_CHALLENGES = RAW.map((c) => ({
        id: c.id,
        titleES: c.t[0],
        titleEN: c.t[1],
        descES: c.d[0],
        descEN: c.d[1],
        briefES: c.brief[0],
        briefEN: c.brief[1],
        hintsES: c.hints.map((h) => h[0]),
        hintsEN: c.hints.map((h) => h[1]),
        points: POINTS[c.diff],
        category: c.cat,
        difficulty: c.diff,
        diffClass: 'diff-' + c.diff.toLowerCase(),
        tags: c.tags,
        assets: c.files.map((name) => ({ name, path: F + c.id + '/' + name }))
    }));
})();
