/*
 * Registro de comprobaciones de Learn.
 *
 * Las rutas se definen en sus propios archivos, que se apuntan aquí:
 *   js/learn-linux.js  misiones de Linux (se resuelven en la terminal)
 *   js/learn-bash.js   misiones de Bash (se resuelven en el editor)
 *
 *   db[código]       { title, hint, hintEn, probe, validator }
 *                    validator(foto) devuelve true, false o un texto que
 *                    explica por qué no se ha superado
 *   bashMap[código]  cómo se aplica lo escrito en el editor: se guarda como
 *                    `file` y se ejecutan las órdenes de `run`
 *   key[código]      lo que tiene que aparecer sí o sí: [nombre, patrón]
 */
(function () {
    const db = {};
    const bashMap = {};
    const key = {};

    /**
     * Nombres de lo que falta en `source`: lo tecleado en la terminal (Linux)
     * o el código del editor (Bash).
     */
    function keyRules(modId, source) {
        const text = String(source || '');
        return (key[modId] || []).filter((rule) => !rule[1].test(text)).map((rule) => rule[0]);
    }

    window.BXF_LESSONS = { db, bashMap, key, keyRules };
})();
