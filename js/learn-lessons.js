/*
 * Lecciones de Learn: qué comprueba cada una.
 *
 * `db` trae, por lección, la pista y un validador que recibe una foto de los
 * archivos de la máquina ({ ruta: [líneas] }) y devuelve si el objetivo está
 * cumplido. `bashMap` dice cómo aplicar lo escrito en el editor de las
 * lecciones de Bash. `key` es lo que tiene que aparecer sí o sí: comandos
 * tecleados (Linux) o construcciones en el código (Bash).
 */
(function () {
    const readVFileText = (v, path) => ((v[path] || []).join('\n'));
    const hasAllPatterns = (text, patterns) => patterns.every((rx) => rx.test(text));
    const hasAnyPattern = (text, patterns) => patterns.some((rx) => rx.test(text));

    const db = {
        'LX-1.1': { title:'Navigation 101', cat:'Linux', diff:'Easy', hint:'Touch ~/contact_complete after exploring the home directory.', validator: v => !!v['/home/entity/contact_complete'] },
        'LX-1.2': { title:'Ghost in the Machine', cat:'Linux', diff:'Easy', hint:'Create ~/.hidden/key.txt to prove the hidden workspace exists.', validator: v => !!v['/home/entity/.hidden/key.txt'] },
        'LX-1.3': { title:'Information Retrieval', cat:'Linux', diff:'Easy', hint:'Create a log file and mark it reviewed with /home/entity/ctf/log_reviewed.', validator: v => !!v['/home/entity/ctf/log_reviewed'] },
        'LX-2.1': { title:'The Hidden Truth', cat:'Linux', diff:'Easy', hint:'Use find and record your result in /home/entity/ctf/passwd_found.', validator: v => !!v['/home/entity/ctf/passwd_found'] },
        'LX-2.2': { title:'Identity Scan', cat:'Linux', diff:'Easy', hint:'Run id, whoami, groups and then touch /home/entity/ctf/identity_scan.', validator: v => !!v['/home/entity/ctf/identity_scan'] },
        'LX-2.3': { title:'Stream Redirection', cat:'Linux', diff:'Easy', hint:'Pipe output into a file such as /home/entity/ctf/stream_result.txt.', validator: v => !!v['/home/entity/ctf/stream_result.txt'] },
        'LX-3.1': { title:'Process Control', cat:'Linux', diff:'Easy', hint:'Inspect processes and create /home/entity/ctf/process_control when ready.', validator: v => !!v['/home/entity/ctf/process_control'] },
        'LX-3.2': { title:'Security Protocols', cat:'Linux', diff:'Easy', hint:'Secure a secret file and leave /home/entity/ctf/secret in place.', validator: v => !!v['/home/entity/ctf/secret'] },
        'LX-3.3': { title:'Network Link', cat:'Linux', diff:'Easy', hint:'Record network info to /home/entity/ctf/net_scan.', validator: v => !!v['/home/entity/ctf/net_scan'] },
        'LX-4.1': { title:'Text Surgery', cat:'Linux', diff:'Easy', hint:'Use sed to replace OLD with NEW and save a marker file.', validator: v => !!v['/home/entity/ctf/text_surgery'] },
        'LX-4.2': { title:'Data Extraction', cat:'Linux', diff:'Easy', hint:'Use awk and then create /home/entity/ctf/user_columns.', validator: v => !!v['/home/entity/ctf/user_columns'] },
        'LX-5.1': { title:'System Hardening', cat:'Linux', diff:'Easy', hint:'Find SUID files and save results to /home/entity/ctf/suid_list.', validator: v => !!v['/home/entity/ctf/suid_list'] },
        'LX-6.1': { title:'Journal Merge', cat:'Linux', diff:'Easy', hint:'Concatenate two logs into merged.log.', validator: v => (v['/home/entity/ctf/merged.log']||[]).length >= 2 },
        'LX-6.2': { title:'Disk Snapshot', cat:'Linux', diff:'Easy', hint:'Save df output to a file.', validator: v => (v['/home/entity/ctf/df_snapshot.txt']||[]).join('\n').includes('Filesystem') },
        'LX-1.4': { title:'Copy Channel', cat:'Linux', diff:'Easy', hint:'cp orig to dupe, then touch /home/entity/ctf/copy_lab.', validator: v => !!v['/home/entity/ctf/copy_lab'] && !!v['/home/entity/ctf/dupe.txt'] },
        'LX-1.5': { title:'Rename Runway', cat:'Linux', diff:'Easy', hint:'mv inbox to outbox and touch rename_done.', validator: v => !!v['/home/entity/ctf/rename_done'] && !!v['/home/entity/ctf/outbox.txt'] },
        'LX-2.4': { title:'Find Journal', cat:'Linux', diff:'Easy', hint:'Redirect find output to /home/entity/ctf/find_glob_log.', validator: v => !!v['/home/entity/ctf/find_glob_log'] },
        'LX-2.5': { title:'Uniq Stack', cat:'Linux', diff:'Easy', hint:'printf lines | sort | uniq > sortuniq_out', validator: v => { const t = (v['/home/entity/ctf/sortuniq_out']||[]).join('\n'); return t.includes('a') && t.includes('b'); } },
        'LX-3.4': { title:'Process Ack', cat:'Linux', diff:'Easy', hint:'ps aux > ps_snapshot and touch proc_ready.', validator: v => !!v['/home/entity/ctf/proc_ready'] && !!v['/home/entity/ctf/ps_snapshot'] },
        'LX-3.5': { title:'Socket Clip', cat:'Linux', diff:'Easy', hint:'ss -antp | head -5 > ss_sample', validator: v => !!v['/home/entity/ctf/ss_sample'] },
        'LX-4.3': { title:'Grep Pack', cat:'Linux', diff:'Easy', hint:'grep BXF grep_src.txt > grep_pack', validator: v => !!v['/home/entity/ctf/grep_pack'] && (v['/home/entity/ctf/grep_pack']||[]).join('\n').includes('BXF') },
        'LX-4.4': { title:'Word Metrics', cat:'Linux', diff:'Easy', hint:'wc -l wc_src.txt > wc_report', validator: v => /\d/.test((v['/home/entity/ctf/wc_report']||[]).join(' ')) },
        'LX-5.2': { title:'Checksum Lineage', cat:'Linux', diff:'Easy', hint:'md5sum md_a.txt > md5_manifest', validator: v => !!v['/home/entity/ctf/md5_manifest'] },
        'LX-5.3': { title:'Diff Briefing', cat:'Linux', diff:'Easy', hint:'diff d1.txt d2.txt > diff_brief', validator: v => !!v['/home/entity/ctf/diff_brief'] && ((v['/home/entity/ctf/diff_brief']||[]).join('\n').trim().length > 0) },
        'LX-6.3': { title:'Archive Pulse', cat:'Linux', diff:'Easy', hint:'tar -czf minimal.tar.gz md_a.txt', validator: v => !!v['/home/entity/ctf/minimal.tar.gz'] },
        'LX-6.4': { title:'Magic Bytes', cat:'Linux', diff:'Easy', hint:'file sample.txt > file_types.txt', validator: v => !!v['/home/entity/ctf/file_types.txt'] && (v['/home/entity/ctf/file_types.txt']||[]).join('\n').toLowerCase().includes('ascii') },
        'LX-7.1': { title:'Env Snapshot', cat:'Linux', diff:'Easy', hint:'env | head -20 > env_dump.txt', validator: v => !!v['/home/entity/ctf/env_dump.txt'] && (v['/home/entity/ctf/env_dump.txt']||[]).length >= 1 },
        'LX-7.2': { title:'Tee Fork', cat:'Linux', diff:'Easy', hint:'echo OK | tee tee_a.txt > tee_b.txt', validator: v => !!v['/home/entity/ctf/tee_a.txt'] && !!v['/home/entity/ctf/tee_b.txt'] },
        'LX-7.3': { title:'Head & Tail Story', cat:'Linux', diff:'Easy', hint:'head/tail story.txt into head_story and tail_story', validator: v => !!v['/home/entity/ctf/head_story.txt'] && !!v['/home/entity/ctf/tail_story.txt'] },
        'LX-8.1': { title:'Hex Note', cat:'Linux', diff:'Easy', hint:'echo BXF | xxd > hex_sample.txt', validator: v => !!v['/home/entity/ctf/hex_sample.txt'] },
        'LX-8.2': { title:'BXF Hunt', cat:'Linux', diff:'Easy', hint:'grep BXF blob.txt > strings_hit.txt', validator: v => !!v['/home/entity/ctf/strings_hit.txt'] && (v['/home/entity/ctf/strings_hit.txt']||[]).join('\n').includes('BXF') },
        'LX-8.3': { title:'Pipeline Capstone', cat:'Linux', diff:'Easy', hint:'echo capstone > cap_plain.txt; md5sum cap_plain.txt > cap_md5.txt; touch pipeline_capstone', validator: v => !!v['/home/entity/ctf/pipeline_capstone'] && !!v['/home/entity/ctf/cap_md5.txt'] },
        'BA-1.1': { title:'Hello Bash', cat:'Scripting', diff:'Easy', hint:'Create script.sh that prints a greeting (Hello World, HI, or HOLA)', validator: (v) => {
            const t = readVFileText(v, '/home/entity/ctf/script.sh');
            return hasAllPatterns(t, [/echo\b/i]) && hasAnyPattern(t, [/\bhello\b/i, /\bhola\b/i, /\bhi\b/i, /\bhey\b/i, /\bgreetings?\b/i]);
        } },
        'BA-1.2': { title:'Neural Variables', cat:'Scripting', diff:'Easy', hint:'Store a value and save it to /home/entity/ctf/var_saved.', validator: v => !!v['/home/entity/ctf/var_saved'] },
        'BA-2.1': { title:'Numerical Branching', cat:'Scripting', diff:'Easy', hint:'Use if/else logic and create /home/entity/ctf/branch_result.', validator: v => !!v['/home/entity/ctf/branch_result'] },
        'BA-2.2': { title:'File Verifiers', cat:'Scripting', diff:'Easy', hint:'Check a file exists and mark /home/entity/ctf/config_verified.', validator: v => !!v['/home/entity/ctf/config_verified'] },
        'BA-3.1': { title:'Recursive Scans', cat:'Scripting', diff:'Easy', hint:'Use a for loop and save output to /home/entity/ctf/loop_output.', validator: v => !!v['/home/entity/ctf/loop_output'] },
        'BA-3.2': { title:'Loop Constraints', cat:'Scripting', diff:'Easy', hint:'Use while loop and create /home/entity/ctf/counter_done.', validator: v => !!v['/home/entity/ctf/counter_done'] },
        'BA-4.1': { title:'Subroutine Definition', cat:'Scripting', diff:'Easy', hint:'Define a function and write a greeting file like /home/entity/ctf/greeted.', validator: v => !!v['/home/entity/ctf/greeted'] },
        'BA-5.1': { title:'Array Matrices', cat:'Scripting', diff:'Easy', pts:20, hint:'Initialize an array and save an accessed value to /home/entity/ctf/array_value.', validator: v => !!v['/home/entity/ctf/array_value'] },
        'BA-6.1': { title:'Logic Gate Sim', cat:'Scripting', diff:'Medium', pts:25, hint:'Create logic.sh to print AND, OR, XOR of two inputs.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/logic.sh');
            return hasAnyPattern(t, [/\bAND\b/i, /\bOR\b/i, /\bXOR\b/i]) && hasAnyPattern(t, [/&&/, /\|\|/, /\^/, /\bif\b/]);
        }, steps:[{i:'Create the script:',c:'nano /home/entity/ctf/logic.sh'},{i:'Add logic comparison:',c:'./logic.sh 1 0'},{i:'Finalize:',c:'submit BA-6.1'}] },
        'BA-6.2': { title:'Prime Filter', cat:'Scripting', diff:'Medium', pts:25, hint:'Create primes.sh to find primes between 1 and 20.', validator: (v) => {
            const raw = (v['/home/entity/ctf/primes.txt'] || []).join('\n');
            if (!String(raw).trim()) return false;
            const nums = (String(raw).match(/\d+/g) || []).map((x) => parseInt(x, 10)).filter((n) => Number.isFinite(n));
            const got = new Set(nums);
            const need = [2, 3, 5, 7, 11, 13, 17, 19];
            for (const w of need) { if (!got.has(w)) return false; }
            for (const g of got) {
                if (g < 1 || g > 20) return false;
                if (need.indexOf(g) < 0) return false;
            }
            return true;
        }, steps:[{i:'Compute primes using a loop and conditions:',c:'./primes.sh > /home/entity/ctf/primes.txt'},{i:'Verify:',c:'cat /home/entity/ctf/primes.txt'},{i:'Finalize:',c:'submit BA-6.2'}] },
        'BA-6.3': { title:'Fibonacci Gen', cat:'Scripting', diff:'Medium', pts:25, hint:'Create fib.sh to print first 5 fibonacci numbers.', validator: v => {
            const t = (v['/home/entity/ctf/fib.txt'] || []).join(' ').replace(/\s+/g, ' ').trim();
            return t.includes('0 1 1 2 3');
        }, steps:[{i:'Generate sequence:',c:'./fib.sh 5 > /home/entity/ctf/fib.txt'},{i:'Check file:',c:'cat /home/entity/ctf/fib.txt'},{i:'Finalize:',c:'submit BA-6.3'}] },
        'BA-7.1': { title:'Log Scraper', cat:'Scripting', diff:'Medium', pts:30, hint:'Extract emails from logs into emails.txt.', validator: v => (v['/home/entity/ctf/emails.txt']||[]).some(l=>l.includes('@')), steps:[{i:'Use grep to extract pattern:',c:'grep -E "[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\\.[a-zA-Z]{2,}" syslog.log > /home/entity/ctf/emails.txt'},{i:'Finalize:',c:'submit BA-7.1'}] },
        'BA-7.2': { title:'Config Sanitizer', cat:'Scripting', diff:'Medium', pts:30, hint:'Remove comments (#) from config and save to clean.conf.', validator: v => { const L = v['/home/entity/ctf/clean.conf'] || []; return L.length > 0 && L.every((l) => !String(l).trim().startsWith('#')); }, steps:[{i:'Use sed to remove lines starting with #:',c:'sed "/^#/d" app.conf > /home/entity/ctf/clean.conf'},{i:'Finalize:',c:'submit BA-7.2'}] },
        'BA-7.3': { title:'JSON Extractor', cat:'Scripting', diff:'Medium', pts:35, hint:'Extract the "key" value from data.json into value.txt.', validator: v => { const t = (v['/home/entity/ctf/value.txt'] || []).join('\n').trim(); return t.length > 0 && /secret_value/.test(t); }, steps:[{i:'Parse JSON using grep or python:',c:'grep -v "{" data.json | cut -d":" -f2 | tr -d \'" \',\' > /home/entity/ctf/value.txt'},{i:'Finalize:',c:'submit BA-7.3'}] },
        'BA-8.1': { title:'File Sanitizer', cat:'Scripting', diff:'Medium', pts:25, hint:'Lowercase all .TXT files in ctf directory.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/sanitize.sh');
            return hasAnyPattern(t, [/\bmv\b/i, /\brename\b/i]) && hasAnyPattern(t, [/\btr\b/i, /tolower/i, /\$\{[^}]*,,\}/]);
        }, steps:[{i:'Create renaming script:',c:'nano /home/entity/ctf/sanitize.sh'},{i:'Execute:',c:'bash /home/entity/ctf/sanitize.sh'},{i:'Finalize:',c:'submit BA-8.1'}] },
        'BA-8.2': { title:'Traversal Shield', cat:'Scripting', diff:'Hard', pts:40, hint:'Create shield.sh to detect "../" in a string.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/shield.sh');
            return hasAnyPattern(t, [/\.\.\//, /\btraversal\b/i]) && hasAnyPattern(t, [/\bif\b/, /\bcase\b/, /\bgrep\b/, /\[\[/, /\[/]);
        }, steps:[{i:'Implement security check:',c:'nano /home/entity/ctf/shield.sh'},{i:'Test with malicious input:',c:'./shield.sh "../../etc/passwd"'},{i:'Finalize:',c:'submit BA-8.2'}] },
        'BA-8.3': { title:'Bit Slicer', cat:'Scripting', diff:'Medium', pts:30, hint:'Extract characters 5-10 of a string into sub.txt.', validator: v => !!v['/home/entity/ctf/sub.txt'], steps:[{i:'Use parameter expansion or cut:',c:'echo "BreakerXFixerGrid" | cut -c5-10 > /home/entity/ctf/sub.txt'},{i:'Finalize:',c:'submit BA-8.3'}] },
        'BA-9.1': { title:'Arity Guard', cat:'Scripting', diff:'Easy', pts:20, hint:'Check if exactly 3 arguments were provided.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/arity.sh');
            return hasAnyPattern(t, [/\$#/, /\$\{#\*?\}/]) && hasAnyPattern(t, [/-eq\s*3/, /==\s*3/, /-ne\s*3/]);
        }, steps:[{i:'Check argument count:',c:'nano /home/entity/ctf/arity.sh'},{i:'Test:',c:'./arity.sh 1 2 3'},{i:'Finalize:',c:'submit BA-9.1'}] },
        'BA-9.2': { title:'Flag Parser', cat:'Scripting', diff:'Medium', pts:35, hint:'Parse --help and --version flags in flags.sh.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/flags.sh');
            return hasAnyPattern(t, [/\-\-help/, /\-h\b/]) && hasAnyPattern(t, [/\-\-version/, /\-v\b/]) && hasAnyPattern(t, [/\bcase\b/, /\bgetopts\b/, /\bif\b/]);
        }, steps:[{i:'Implement switch-case or getopts:',c:'nano /home/entity/ctf/flags.sh'},{i:'Test:',c:'./flags.sh --help'},{i:'Finalize:',c:'submit BA-9.2'}] },
        'BA-9.3': { title:'Env Injector', cat:'Scripting', diff:'Easy', pts:20, hint:'Save the current PATH to /home/entity/ctf/my_path.', validator: v => !!v['/home/entity/ctf/my_path'], steps:[{i:'Capture env variable:',c:'echo $PATH > /home/entity/ctf/my_path'},{i:'Finalize:',c:'submit BA-9.3'}] },
        'BA-10.1': { title:'Stream Diverter', cat:'Scripting', diff:'Medium', pts:30, hint:'Redirect stdout to out.log and stderr to err.log.', validator: v => !!v['/home/entity/ctf/out.log'] && !!v['/home/entity/ctf/err.log'], steps:[{i:'Perform redirection:',c:'ls /home /root > /home/entity/ctf/out.log 2> /home/entity/ctf/err.log'},{i:'Finalize:',c:'submit BA-10.1'}] },
        'BA-10.2': { title:'Tee Junction', cat:'Scripting', diff:'Medium', pts:30, hint:'Write output to both file1.txt and file2.txt simultaneously.', validator: v => !!v['/home/entity/ctf/file1.txt'] && !!v['/home/entity/ctf/file2.txt'], steps:[{i:'Use tee command:',c:'echo "DUAL_WRITE" | tee /home/entity/ctf/file1.txt > /home/entity/ctf/file2.txt'},{i:'Finalize:',c:'submit BA-10.2'}] },
        'BA-10.3': { title:'Proc Substitution', cat:'Scripting', diff:'Hard', pts:45, hint:'Use diff on two files and save the differences to diff_res.', validator: v => ((v['/home/entity/ctf/diff_res']||[]).join('\n').trim().length > 0), steps:[{i:'Create two files and diff:',c:'echo a > /home/entity/ctf/d1.txt && echo b > /home/entity/ctf/d2.txt && diff /home/entity/ctf/d1.txt /home/entity/ctf/d2.txt > /home/entity/ctf/diff_res'},{i:'Finalize:',c:'submit BA-10.3'}] },
        'BA-11.1': { title:'The Signal Trap', cat:'Scripting', diff:'Medium', pts:35, hint:'Use trap to clean up /tmp/scratch on exit.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/trap.sh');
            return hasAllPatterns(t, [/\btrap\b/i]) && hasAnyPattern(t, [/\brm\b/i, /\bcleanup\b/i, /\/tmp\/scratch/]);
        }, steps:[{i:'Define trap handler:',c:'nano /home/entity/ctf/trap.sh'},{i:'Run:',c:'bash /home/entity/ctf/trap.sh'},{i:'Finalize:',c:'submit BA-11.1'}] },
        'BA-11.2': { title:'Strict Mode', cat:'Scripting', diff:'Easy', pts:25, hint:'Enable strict mode in strict.sh using set -euo.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/strict.sh');
            return hasAnyPattern(t, [/set\s+-[^\n]*e/]) && hasAnyPattern(t, [/set\s+-[^\n]*u/]) && hasAnyPattern(t, [/pipefail/]);
        }, steps:[{i:'Add strict flags:',c:'echo "set -euo pipefail" > /home/entity/ctf/strict.sh'},{i:'Finalize:',c:'submit BA-11.2'}] },
        'BA-11.3': { title:'Watchdog Timer', cat:'Scripting', diff:'Hard', pts:50, hint:'Create a script that exits if a file remains unchanged for 5s.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/watchdog.sh');
            return hasAnyPattern(t, [/\bsleep\b/]) && hasAnyPattern(t, [/\bexit\b/, /\btimeout\b/i, /\bkill\b/]);
        }, steps:[{i:'Implement monitoring timer:',c:'nano /home/entity/ctf/watchdog.sh'},{i:'Test:',c:'./watchdog.sh marker.file'},{i:'Finalize:',c:'submit BA-11.3'}] },
        'BA-12.1': { title:'Frequency Counter', cat:'Scripting', diff:'Medium', pts:35, hint:'Count occurrences of words in an array and save to freq.txt.', validator: v => !!v['/home/entity/ctf/freq.txt'], steps:[{i:'Count frequencies:',c:'echo "alpha beta alpha" | tr " " "\\n" | sort | uniq -c > /home/entity/ctf/freq.txt'},{i:'Finalize:',c:'submit BA-12.1'}] },
        'BA-12.2': { title:'Array Reverser', cat:'Scripting', diff:'Medium', pts:35, hint:'Reverse the elements of an array into rev.txt.', validator: v => !!v['/home/entity/ctf/rev.txt'], steps:[{i:'Implement reversal logic:',c:'nano /home/entity/ctf/rev.sh'},{i:'Run:',c:'./rev.sh "1 2 3" > /home/entity/ctf/rev.txt'},{i:'Finalize:',c:'submit BA-12.2'}] },
        'BA-12.3': { title:'Matrix Transposer', cat:'Scripting', diff:'Hard', pts:55, hint:'Swap rows and columns of a 2x2 grid in transposed.txt.', validator: v => !!v['/home/entity/ctf/transposed.txt'], steps:[{i:'Implement matrix swap:',c:'nano /home/entity/ctf/transpose.sh'},{i:'Run:',c:'./transpose.sh "1 2; 3 4" > /home/entity/ctf/transposed.txt'},{i:'Finalize:',c:'submit BA-12.3'}] },
        'BA-13.1': { title:'Validation Loop', cat:'Scripting', diff:'Medium', pts:30, hint:'Loop until user enters "BXF" using read.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/input_loop.sh');
            return hasAnyPattern(t, [/\bread\b/]) && hasAnyPattern(t, [/\bwhile\b/, /\buntil\b/, /\bfor\b/]) && hasAnyPattern(t, [/BXF/i]);
        }, steps:[{i:'Create the interactive loop:',c:'nano /home/entity/ctf/input_loop.sh'},{i:'Finalize:',c:'submit BA-13.1'}] },
        'BA-13.2': { title:'Menu Selector', cat:'Scripting', diff:'Medium', pts:35, hint:'Create a select menu with 3 options.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/menu.sh');
            return hasAnyPattern(t, [/\bselect\b/, /\bcase\b/]) && hasAnyPattern(t, [/\)\s*/, /\besac\b/]);
        }, steps:[{i:'Use the select keyword:',c:'nano /home/entity/ctf/menu.sh'},{i:'Finalize:',c:'submit BA-13.2'}] },
        'BA-13.3': { title:'Entity Profiler', cat:'Scripting', diff:'Medium', pts:40, hint:'Collect user data and save a formatted profile.data.', validator: v => !!v['/home/entity/ctf/profile.data'], steps:[{i:'Collect and format data:',c:'echo "NAME: Kyrox; ROLE: Admin" > /home/entity/ctf/profile.data'},{i:'Finalize:',c:'submit BA-13.3'}] },
        'BA-14.1': { title:'Backup Automator', cat:'Scripting', diff:'Medium', pts:45, hint:'Compress the /home/entity/ctf folder into backup.tar.gz.', validator: v => !!v['/home/entity/ctf/backup.tar.gz'], steps:[{i:'Archive and compress:',c:'tar -czf /home/entity/ctf/backup.tar.gz /home/entity/ctf'},{i:'Finalize:',c:'submit BA-14.1'}] },
        'BA-14.2': { title:'Space Monitor', cat:'Scripting', diff:'Hard', pts:50, hint:'Alert if disk usage > 80% (simulated in disk_alert.sh).', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/disk_alert.sh');
            return hasAnyPattern(t, [/\bdf\b/, /\bdu\b/]) && hasAnyPattern(t, [/\bif\b/, /\[\[/, /\[/]) && hasAnyPattern(t, [/80/, />\s*80/, /-gt\s*80/]);
        }, steps:[{i:'Implement resource check:',c:'nano /home/entity/ctf/disk_alert.sh'},{i:'Finalize:',c:'submit BA-14.2'}] },
        'BA-14.3': { title:'Permission Fixer', cat:'Scripting', diff:'Hard', pts:50, hint:'Find non-executable .sh files and fix them.', validator: v => {
            const t = readVFileText(v, '/home/entity/ctf/fix_perms.sh');
            return hasAnyPattern(t, [/\bchmod\b/]) && hasAnyPattern(t, [/\bfind\b/, /\.sh/, /\bfor\b/]);
        }, steps:[{i:'Implement automated fixing:',c:'nano /home/entity/ctf/fix_perms.sh'},{i:'Finalize:',c:'submit BA-14.3'}] },
        'BA-15.1': { title:'Integrity Sentinel', cat:'Scripting', diff:'Hard', pts:55, hint:'Generate md5 hashes of all files in ctf/ and save to checksums.txt.', validator: v => !!v['/home/entity/ctf/checksums.txt'], steps:[{i:'Generate manifests:',c:'md5sum /home/entity/ctf/* > /home/entity/ctf/checksums.txt'},{i:'Finalize:',c:'submit BA-15.1'}] },
        'BA-15.2': { title:'Shadow Auditor', cat:'Scripting', diff:'Hard', pts:60, hint:'Find all files not owned by "entity" and list them in audit_report.', validator: v => !!v['/home/entity/ctf/audit_report'], steps:[{i:'Audit ownership:',c:'find /home/entity/ctf ! -user entity > /home/entity/ctf/audit_report'},{i:'Finalize:',c:'submit BA-15.2'}] },
        'BA-15.3': { title:'Stealth Finder', cat:'Scripting', diff:'Insane', pts:100, hint:'Find hidden files larger than 1MB and save paths to hidden_scan.', validator: v => !!v['/home/entity/ctf/hidden_scan'], steps:[{i:'Filter hidden and size:',c:'find /home/entity/ctf -name ".*" -size +1M > /home/entity/ctf/hidden_scan'},{i:'Finalize:',c:'submit BA-15.3'}] },
        'BA-16.1': { title:'Default parameter expansion', cat:'Scripting', diff:'Easy', pts:22, hint:'Use ${VAR:-fallback} and echo the result into default_demo.txt.', validator: v => ((v['/home/entity/ctf/default_demo.txt']||[]).join('').trim().indexOf('FALLBACK_OK') >= 0) },
        'BA-16.2': { title:'Substring slicing', cat:'Scripting', diff:'Easy', pts:22, hint:'Use ${VAR:offset:length} on WORD=SCRIPTURE and write RIPT to slice_out.txt.', validator: v => ((v['/home/entity/ctf/slice_out.txt']||[]).join('').trim() === 'RIPT') },
        'BA-16.3': { title:'Pattern replacement expansion', cat:'Scripting', diff:'Easy', pts:24, hint:'Use ${VAR//foo/bar} with VAR=foofoo; write result to repl_out.txt.', validator: v => ((v['/home/entity/ctf/repl_out.txt']||[]).join('').trim().indexOf('barbar') >= 0) },
        'BA-17.1': { title:'Here-document output', cat:'Scripting', diff:'Medium', pts:28, hint:'Use cat <<EOF (or <<\'EOF\') to create heredoc_lab.txt containing a line HEREDONE.', validator: v => ((v['/home/entity/ctf/heredoc_lab.txt']||[]).join('\n').indexOf('HEREDONE') >= 0) },
        'BA-17.2': { title:'Arithmetic expansion', cat:'Scripting', diff:'Easy', pts:22, hint:'Write 42 into arith42.txt using only $(( ... )) (no external bc).', validator: v => ((v['/home/entity/ctf/arith42.txt']||[]).join('').trim() === '42') },
        'BA-17.3': { title:'Indexed arrays', cat:'Scripting', diff:'Easy', pts:24, hint:'Declare an array with 3 elements; echo ${#ARR[@]} into array_len.txt (must be 3).', validator: v => ((v['/home/entity/ctf/array_len.txt']||[]).join('').trim() === '3') },
        'BA-18.1': { title:'Command lookup', cat:'Scripting', diff:'Easy', pts:22, hint:'Run command -v bash and redirect stdout to cmd_v.txt (non-empty path).', validator: v => ((v['/home/entity/ctf/cmd_v.txt']||[]).join('').trim().length > 2) },
        'BA-18.2': { title:'Regex match test', cat:'Scripting', diff:'Medium', pts:30, hint:'Use [[ str =~ pattern ]] and if it matches, echo YES > regex_ok.txt else echo NO.', validator: v => ((v['/home/entity/ctf/regex_ok.txt']||[]).join('').trim() === 'YES') },
        'BA-18.3': { title:'Word count pipeline', cat:'Scripting', diff:'Easy', pts:22, hint:'printf three lines then pipe to wc -l; write only the number to wc_lines.txt (expect 3).', validator: v => ((v['/home/entity/ctf/wc_lines.txt']||[]).join('').trim() === '3') },
        'BA-19.1': { title:'Nullglob safety', cat:'Scripting', diff:'Medium', pts:28, hint:'Enable shopt -s nullglob in your snippet and touch nullglob_lab when done.', validator: v => !!v['/home/entity/ctf/nullglob_lab'] && hasAnyPattern(readVFileText(v, '/home/entity/ctf/.learn_submit.sh'), [/nullglob/]) },
        'BA-19.2': { title:'Read into fields', cat:'Scripting', diff:'Medium', pts:30, hint:'In cap_parse.sh, parse first argument as key=value and echo MODE=VALUE into parse_out.txt.', validator: v => ((v['/home/entity/ctf/parse_out.txt']||[]).join('').indexOf('MODE=DEV') >= 0) },
        'BA-19.3': { title:'Retry with backoff', cat:'Scripting', diff:'Hard', pts:45, hint:'In retry_wrap.sh use a loop, sleep, and write READY to retry_state.txt after at least one sleep.', validator: v => ((v['/home/entity/ctf/retry_state.txt']||[]).join('').indexOf('READY') >= 0) && hasAnyPattern(readVFileText(v, '/home/entity/ctf/retry_wrap.sh'), [/\bsleep\b/, /\bwhile\b|\buntil\b|\bfor\b/]) },
    };

    const bashMap = {
        'BA-1.1': { kind: 'file', file: 'script.sh' },
        'BA-1.2': { kind: 'snippet' },
        'BA-2.1': { kind: 'snippet' },
        'BA-2.2': { kind: 'snippet' },
        'BA-3.1': { kind: 'snippet' },
        'BA-3.2': { kind: 'snippet' },
        'BA-4.1': { kind: 'snippet' },
        'BA-5.1': { kind: 'snippet' },
        'BA-6.1': { kind: 'file', file: 'logic.sh' },
        'BA-6.2': { kind: 'file', file: 'primes.sh', postRun: 'bash primes.sh > /home/entity/ctf/primes.txt' },
        'BA-6.3': { kind: 'file', file: 'fib.sh', postRun: 'bash fib.sh 5 > /home/entity/ctf/fib.txt' },
        'BA-7.1': { kind: 'snippet' },
        'BA-7.2': { kind: 'snippet' },
        'BA-7.3': { kind: 'snippet' },
        'BA-8.1': { kind: 'file', file: 'sanitize.sh', postRun: 'bash sanitize.sh' },
        'BA-8.2': { kind: 'file', file: 'shield.sh' },
        'BA-8.3': { kind: 'snippet' },
        'BA-9.1': { kind: 'file', file: 'arity.sh' },
        'BA-9.2': { kind: 'file', file: 'flags.sh' },
        'BA-9.3': { kind: 'snippet' },
        'BA-10.1': { kind: 'snippet' },
        'BA-10.2': { kind: 'snippet' },
        'BA-10.3': { kind: 'snippet' },
        'BA-11.1': { kind: 'file', file: 'trap.sh', postRun: 'bash trap.sh' },
        'BA-11.2': { kind: 'file', file: 'strict.sh' },
        'BA-11.3': { kind: 'file', file: 'watchdog.sh' },
        'BA-12.1': { kind: 'snippet' },
        'BA-12.2': { kind: 'file', file: 'rev.sh', postRun: 'bash rev.sh "1 2 3" > /home/entity/ctf/rev.txt' },
        'BA-12.3': { kind: 'file', file: 'transpose.sh', postRun: 'bash transpose.sh "1 2; 3 4" > /home/entity/ctf/transposed.txt' },
        'BA-13.1': { kind: 'file', file: 'input_loop.sh' },
        'BA-13.2': { kind: 'file', file: 'menu.sh' },
        'BA-13.3': { kind: 'snippet' },
        'BA-14.1': { kind: 'snippet' },
        'BA-14.2': { kind: 'file', file: 'disk_alert.sh' },
        'BA-14.3': { kind: 'file', file: 'fix_perms.sh' },
        'BA-15.1': { kind: 'snippet' },
        'BA-15.2': { kind: 'snippet' },
        'BA-15.3': { kind: 'snippet' },
        'BA-16.1': { kind: 'snippet' },
        'BA-16.2': { kind: 'snippet' },
        'BA-16.3': { kind: 'snippet' },
        'BA-17.1': { kind: 'snippet' },
        'BA-17.2': { kind: 'snippet' },
        'BA-17.3': { kind: 'snippet' },
        'BA-18.1': { kind: 'snippet' },
        'BA-18.2': { kind: 'snippet' },
        'BA-18.3': { kind: 'snippet' },
        'BA-19.1': { kind: 'snippet' },
        'BA-19.2': { kind: 'file', file: 'cap_parse.sh', postRun: 'bash cap_parse.sh MODE=DEV' },
        'BA-19.3': { kind: 'file', file: 'retry_wrap.sh', postRun: 'bash retry_wrap.sh' },
    };

    // Lo que tiene que aparecer sí o sí en cada ejercicio. En las lecciones de
    // Linux se busca en los comandos escritos en la terminal; en las de Bash,
    // en el código. Cada regla es [nombre que se le enseña al alumno, patrón].
    const cmd = (name) => [name, new RegExp('(^|[\\s;|&(`])' + name + '(\\s|$|[;|&)`])', 'm')];
    const LOOP = ['un bucle (for / while)', /\b(for|while|until)\b[\s\S]*\bdo\b/];
    const IF = ['if … then', /\bif\b[\s\S]*\bthen\b/];
    const ARRAY = ['un array', /\w+=\(|declare\s+-[aA]|\$\{#?\w+\[/];
    const TEXT_TOOL = ['grep, sed o awk', /\b(grep|sed|awk)\b/];

    const key = {
        'LX-1.1': [cmd('touch')],
        'LX-1.2': [cmd('mkdir')],
        'LX-2.1': [cmd('find')],
        'LX-2.2': [cmd('id'), cmd('whoami'), cmd('groups')],
        'LX-2.3': [['una tubería o redirección ( | o > )', /[|>]/]],
        'LX-3.1': [cmd('ps')],
        'LX-3.2': [cmd('chmod')],
        'LX-3.3': [['ip, ifconfig, netstat o ss', /\b(ip|ifconfig|netstat|ss)\b/]],
        'LX-4.1': [cmd('sed')],
        'LX-4.2': [cmd('awk')],
        'LX-5.1': [cmd('find'), ['-perm', /-perm\b/]],
        'LX-6.1': [cmd('cat')],
        'LX-6.2': [cmd('df')],
        'LX-1.4': [cmd('cp')],
        'LX-1.5': [cmd('mv')],
        'LX-2.4': [cmd('find')],
        'LX-2.5': [cmd('sort'), cmd('uniq')],
        'LX-3.4': [cmd('ps')],
        'LX-3.5': [['ss o netstat', /\b(ss|netstat)\b/]],
        'LX-4.3': [cmd('grep')],
        'LX-4.4': [cmd('wc')],
        'LX-5.2': [cmd('md5sum')],
        'LX-5.3': [cmd('diff')],
        'LX-6.3': [cmd('tar')],
        'LX-6.4': [cmd('file')],
        'LX-7.1': [cmd('env')],
        'LX-7.2': [cmd('tee')],
        'LX-7.3': [cmd('head'), cmd('tail')],
        'LX-8.1': [cmd('xxd')],
        'LX-8.2': [cmd('grep')],
        'LX-8.3': [cmd('md5sum')],

        'BA-1.1': [cmd('echo')],
        'BA-1.2': [['una variable (NOMBRE=valor y $NOMBRE)', /\b\w+=[\s\S]*\$\{?\w+/]],
        'BA-2.1': [IF, ['else', /\b(else|elif)\b/]],
        'BA-2.2': [IF, ['una comprobación de archivo (-f o -e)', /-[efs]\s/]],
        'BA-3.1': [['for … do … done', /\bfor\b[\s\S]*\bdo\b[\s\S]*\bdone\b/]],
        'BA-3.2': [['while … do … done', /\b(while|until)\b[\s\S]*\bdo\b[\s\S]*\bdone\b/]],
        'BA-4.1': [['una función', /\bfunction\s+\w+|\w+\s*\(\)\s*\{/]],
        'BA-5.1': [ARRAY],
        'BA-6.2': [LOOP],
        'BA-6.3': [LOOP],
        'BA-7.1': [TEXT_TOOL],
        'BA-7.2': [TEXT_TOOL],
        'BA-7.3': [['grep, sed, awk o cut', /\b(grep|sed|awk|cut)\b/]],
        'BA-8.1': [LOOP, cmd('mv')],
        'BA-8.3': [['${VAR:inicio:longitud} o cut', /\$\{\w+:\d+:\d+\}|\bcut\b/]],
        'BA-9.1': [['$#', /\$#/]],
        'BA-9.2': [['--help', /--help/], ['--version', /--version/]],
        'BA-9.3': [['$PATH', /\$\{?PATH\b/]],
        'BA-10.1': [['2> (redirección de errores)', /2>/]],
        'BA-10.2': [cmd('tee')],
        'BA-10.3': [cmd('diff')],
        'BA-11.1': [cmd('trap')],
        'BA-11.2': [['set -euo pipefail', /set\s+-\w*e\w*/]],
        'BA-11.3': [LOOP, cmd('sleep')],
        'BA-12.1': [ARRAY],
        'BA-12.2': [ARRAY, LOOP],
        'BA-13.1': [cmd('read'), LOOP],
        'BA-13.2': [['select', /\bselect\b/]],
        'BA-13.3': [cmd('read')],
        'BA-14.1': [cmd('tar')],
        'BA-14.2': [cmd('df'), IF],
        'BA-14.3': [cmd('find'), cmd('chmod')],
        'BA-15.1': [cmd('md5sum')],
        'BA-15.2': [cmd('find'), ['-user', /-user\b/]],
        'BA-15.3': [cmd('find'), ['-size', /-size\b/]],
        'BA-16.1': [['${VAR:-valor}', /\$\{\w+:-/]],
        'BA-16.2': [['${VAR:inicio:longitud}', /\$\{\w+:\d+:\d+\}/]],
        'BA-16.3': [['${VAR//buscar/cambiar}', /\$\{\w+\/\//]],
        'BA-17.1': [['un here-document (<<)', /<<-?\s*\\?['"]?\w+/]],
        'BA-17.2': [['$(( … ))', /\$\(\(/]],
        'BA-17.3': [ARRAY, ['${#ARR[@]}', /\$\{#\w+\[[@*]\]\}/]],
        'BA-18.1': [['command -v', /\bcommand\s+-v\b/]],
        'BA-18.2': [['[[ … =~ … ]]', /\[\[[^\]]*=~/]],
        'BA-18.3': [cmd('printf'), ['wc -l', /\bwc\s+-l\b/]],
        'BA-19.1': [['shopt -s nullglob', /shopt\s+-s\s+nullglob/]],
        'BA-19.2': [['el primer argumento ($1)', /\$\{?1\b/]],
        'BA-19.3': [LOOP, cmd('sleep')]
    };

    // Lo que no puede aparecer en un ejercicio concreto.
    const banned = {
        'BA-17.2': [['bc', /\bbc\b/]]
    };

    /**
     * Devuelve los nombres de lo que falta (o sobra) en `source`: los comandos
     * tecleados en una lección de Linux, o el código en una de Bash.
     */
    function keyRules(modId, source) {
        const text = String(source || '');
        const missing = (key[modId] || []).filter((rule) => !rule[1].test(text)).map((rule) => rule[0]);
        const extra = (banned[modId] || []).filter((rule) => rule[1].test(text)).map((rule) => 'sin ' + rule[0]);
        return missing.concat(extra);
    }

    window.BXF_LESSONS = { db, bashMap, key, keyRules };
})();
