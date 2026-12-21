/*
 * Terminal animada de la portada: escribe en bucle una sesión de pentesting
 * contra una máquina de laboratorio (reconocimiento → enumeración → acceso →
 * escalada → flag). Es decorativa: no ejecuta nada.
 */
(function () {
    const body = document.getElementById('hero-term');
    if (!body) return;

    const PROMPT = '<span class="p">kyrox@bxf</span> <span class="dim">~</span> $ ';
    const MAX_LINES = 13;
    const SESSION = [
        {
            cmd: 'nmap -sC -sV -p- --min-rate 5000 10.10.11.227',
            out: [
                '<span class="dim">PORT   STATE SERVICE VERSION</span>',
                '22/tcp <span class="ok">open</span>  ssh     OpenSSH 8.9p1',
                '80/tcp <span class="ok">open</span>  http    nginx 1.18.0'
            ]
        },
        {
            cmd: 'echo "10.10.11.227 tickets.keeper.htb" | sudo tee -a /etc/hosts',
            out: ['10.10.11.227 tickets.keeper.htb']
        },
        {
            cmd: 'ffuf -u http://tickets.keeper.htb/FUZZ -w common.txt -mc 200,301',
            out: [
                'rt                  <span class="dim">[Status: 301, Size: 169]</span>',
                'index.html          <span class="dim">[Status: 200, Size: 149]</span>'
            ]
        },
        {
            cmd: 'whatweb http://tickets.keeper.htb/rt/',
            out: ['<span class="b">[200 OK]</span> Request-Tracker[4.4.4], nginx[1.18.0], PasswordField']
        },
        {
            cmd: 'hydra -l root -P defaults.txt tickets.keeper.htb http-post-form "/rt/:user=^USER^&pass=^PASS^:incorrect"',
            out: ['<span class="ok">[80][http-post-form]</span> login: <span class="c">root</span>  password: <span class="r">********</span>']
        },
        {
            cmd: 'ssh lnorgaard@keeper.htb',
            out: ['<span class="dim">Welcome to Ubuntu 22.04.3 LTS</span>', 'lnorgaard@keeper:~$ cat user.txt', '<span class="c">bxf{…}</span>']
        },
        {
            cmd: 'find / -perm -4000 -type f 2>/dev/null | head -3',
            out: ['/usr/bin/sudo', '/usr/bin/passwd', '/usr/bin/su']
        },
        {
            cmd: 'strings KeePassDumpFull.dmp | grep -a "●" | head -1',
            out: ['<span class="dim">master key recovered:</span> <span class="r">●●●●●●●●●●●●</span>']
        },
        {
            cmd: 'submit bxf{…}',
            out: ['<span class="ok">✓ flag correcta</span>  +75 pts']
        }
    ];

    const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const lines = [];
    let visible = true;

    const render = (typing) => {
        const shown = lines.slice(-MAX_LINES).join('\n');
        const current = PROMPT + '<span class="c">' + escapeHtml(typing || '') + '</span><span class="term__cursor"></span>';
        body.innerHTML = (shown ? shown + '\n' : '') + current;
        body.scrollTop = body.scrollHeight;
    };

    const whileHidden = async () => {
        while (!visible || document.hidden) await sleep(400);
    };

    const run = async () => {
        for (;;) {
            for (const step of SESSION) {
                await whileHidden();
                for (let i = 1; i <= step.cmd.length; i++) {
                    render(step.cmd.slice(0, i));
                    await sleep(22 + Math.random() * 38);
                }
                await sleep(320);
                lines.push(PROMPT + '<span class="c">' + escapeHtml(step.cmd) + '</span>');
                for (const line of step.out) {
                    lines.push(line);
                    render('');
                    await sleep(160);
                }
                lines.push('');
                render('');
                await sleep(1100);
            }
            await sleep(2600);
            lines.length = 0;
            render('');
            await sleep(500);
        }
    };

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    if ('IntersectionObserver' in window) {
        new IntersectionObserver((entries) => {
            visible = entries[0].isIntersecting;
        }).observe(body);
    }
    lines.length = 0;
    run();
})();
