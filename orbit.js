// Full-window figure eights, based on the small loop beside the motto.
(() => {
    'use strict';

    const paper = document.getElementById('orbit-paper');
    const bar = document.getElementById('orbit-bar');
    const contact = document.getElementById('orbit-contact');
    const pause = document.getElementById('orbit-pause');
    const ctx = paper.getContext('2d');
    const header = bar.getContext('2d');
    const footer = contact.getContext('2d');
    if (!ctx || !header || !footer) return;

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const fine = matchMedia('(hover: hover) and (pointer: fine)');
    const palette = getComputedStyle(document.documentElement);
    const ink = palette.getPropertyValue('--main').trim();
    const gold = palette.getPropertyValue('--accent').trim();
    const tau = Math.PI * 2;
    const tone = .95;
    const stars = [];
    let width, height, unit, portrait, steps;
    let inContact = !('IntersectionObserver' in window);
    let playing = !reduced.matches;
    let frame = 0, previous = null, time = 0;
    let target = null, mouseX = 0, mouseY = 0, leanX = 0, leanY = 0;

    function resize() {
        const rect = paper.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        width = rect.width;
        height = rect.height;
        portrait = height > width * 1.09;
        steps = Math.min(312, Math.max(156, Math.round((portrait ? height : width) / 6)));
        unit = Math.min(1.22, Math.max(.68, Math.min(width, height) / 780));

        // Limit the backing store on large or high-density displays.
        const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3800000 / (width * height)));
        paper.width = Math.round(width * ratio);
        paper.height = Math.round(height * ratio);
        bar.width = paper.width;
        bar.height = Math.max(1, Math.round(bar.clientHeight * ratio));
        ctx.setTransform(paper.width / width, 0, 0, paper.height / height, 0, 0);
        ctx.lineJoin = ctx.lineCap = 'round';

        // A fixed seed keeps the same constellation when returning to a window size.
        let seed = 123;
        const random = () => {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            return seed / 4294967296;
        };
        const cols = Math.max(5, Math.round(width / 102));
        const rows = Math.max(5, Math.round(height / 102));
        stars.length = 0;
        for (let i = 0; i < cols * rows; i++) {
            stars.push({
                x: (i % cols + .08 + .84 * random()) * width / cols,
                y: (Math.floor(i / cols) + .1 + .8 * random()) * height / rows,
                phase: tau * random(), speed: .26 + .46 * random(), radius: .7 + random() * 1.25,
                spark: i % 17 === 1, yellow: i % 13 === 7
            });
        }
        draw();
    }

    function dot(x, y, radius, color, alpha, outline = false) {
        ctx.fillStyle = color;
        ctx.globalAlpha = alpha * tone;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, tau);
        ctx.fill();
        if (outline) {
            ctx.strokeStyle = ink;
            ctx.lineWidth = .9;
            ctx.stroke();
        }
    }

    function drawStars() {
        for (const star of stars) {
            const p = time * star.speed + star.phase;
            let x = star.x + unit * (20 * Math.sin(.72 * p) + 8 * Math.cos(p * 1.8));
            let y = star.y + unit * (15 * Math.cos(p) + 8 * Math.sin(p * .77));
            if (target) {
                const dx = x - mouseX, dy = y - mouseY;
                const push = .17 * Math.exp(-(dx * dx + dy * dy) / 15700);
                x += push * dx;
                y += push * dy;
            }
            const intensity = .72 + .28 * Math.sin(p);
            if (star.spark) {
                const r = unit * (5.6 + 2 * Math.sin(p));
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(p * .19);
                ctx.fillStyle = ink;
                ctx.globalAlpha = .61 * intensity * tone;
                ctx.beginPath();
                ctx.moveTo(0, -r);
                for (let i = 0; i < 4; i++) {
                    ctx.quadraticCurveTo(r * .065, -r * .065, r, 0);
                    ctx.rotate(Math.PI / 2);
                }
                ctx.fill();
                ctx.restore();
            } else if (star.yellow) {
                dot(x, y, unit * 3.3, gold, .89 * intensity);
            } else {
                dot(x, y, unit * star.radius, ink, .53 * intensity);
            }
        }
    }

    function drawOrbits() {
        const drift = .138 * Math.sin(.24 * time) + leanX * .12;
        const turn = .205 + .063 * Math.sin(.26 * time) + .06 * leanY;
        const spread = .275 + .12 * Math.sin(.26 * time);
        const cx = .5 + .024 * Math.sin(.25 * time);
        const cy = .507 + .02 * Math.cos(.33 * time);

        // The moving dots and strokes use the same 1:2 Lissajous curves.
        let x, y;
        function point(angle, offset, secondary) {
            const v = Math.sin(angle);
            const u = (.548 + .017 * offset) * v + .006 * offset * Math.sin(3 * angle + .4 * time);
            const z = (.332 + .038 * offset) * Math.sin(2 * angle + drift + offset * spread)
                - v * (turn + .034 * offset);
            if (secondary) {
                x = (portrait ? .46 - z * .91 : .45 + u * 1.18) * width;
                y = (portrait ? .56 + u * 1.2 : .46 - z * .90) * height;
            } else {
                x = (portrait ? cy + z : cx + u) * width;
                y = (portrait ? 1 - cx - u : cy + z) * height;
            }
        }
        ctx.strokeStyle = ink;
        for (const secondary of [false, true]) {
            const count = secondary ? 1 : (portrait ? 3 : 4);
            for (let j = -count; j <= count; j++) {
                const offset = secondary ? j * .35 : j / count;
                ctx.beginPath();
                for (let i = 0; i <= steps; i++) {
                    point(tau * i / steps, offset, secondary);
                    ctx.lineTo(x, y);
                }
                ctx.closePath();
                ctx.lineWidth = (secondary ? .88 : j === 0 ? 1.38 : 1.01) * Math.max(.86, unit);
                ctx.globalAlpha = (secondary ? .09 : j === 0 ? .36 : .208 - .05 * Math.abs(offset)) * tone;
                ctx.stroke();
            }
        }
        for (let j = 0; j < 5; j++) {
            const secondary = j >= 3;
            const phase = secondary ? 1.14 + (j - 3) * Math.PI : -.84 + j * tau / 3;
            point(time * tau / (secondary ? -54 : 42) + phase, 0, secondary);
            const yellow = j === 0 || j === 3;
            const radius = yellow ? (j === 0 ? 6.3 : 4.4) : 2.85;
            dot(x, y, unit * radius, yellow ? gold : ink, secondary ? .69 : .86, yellow);
        }
    }

    function drawContact() {
        if (!inContact) return;
        if (contact.width !== paper.width) contact.width = paper.width;
        if (contact.height !== paper.height) contact.height = paper.height;
        footer.clearRect(0, 0, contact.width, contact.height);
        footer.drawImage(paper, 0, 0);
        footer.globalCompositeOperation = 'source-in';
        footer.fillStyle = '#E0EBFF';
        footer.fillRect(0, 0, contact.width, contact.height);
        footer.globalCompositeOperation = 'source-over';
    }

    function draw() {
        ctx.clearRect(0, 0, width, height);
        drawOrbits();
        drawStars();
        // Keep the sticky bar opaque to scrolling text while continuing the lines.
        header.clearRect(0, 0, bar.width, bar.height);
        header.drawImage(paper, 0, 0, bar.width, bar.height, 0, 0, bar.width, bar.height);
        drawContact();
    }

    function animate(now) {
        frame = requestAnimationFrame(animate);
        const elapsed = previous === null ? 1 / 30 : (now - previous) / 1000;
        if (elapsed < 1 / 30 - .001) return;
        previous = now;
        const dt = Math.min(.074, elapsed);
        time += dt;
        const ease = 1 - Math.exp(-dt / .145);
        if (target) {
            mouseX += (target.x - mouseX) * ease;
            mouseY += (target.y - mouseY) * ease;
        }
        leanX += ((target ? mouseX / width - .5 : 0) - leanX) * ease;
        leanY += ((target ? mouseY / height - .5 : 0) - leanY) * ease;
        draw();
    }

    function syncPlayback() {
        cancelAnimationFrame(frame);
        previous = null;
        if (playing && !document.hidden) frame = requestAnimationFrame(animate);
        pause.classList.toggle('paused', !playing);
        pause.title = playing ? 'Pause background animation' : 'Play background animation';
        pause.setAttribute('aria-label', pause.title);
    }

    window.addEventListener('pointermove', e => {
        if (!playing || !fine.matches || e.pointerType === 'touch') return;
        if (!target) { mouseX = e.clientX; mouseY = e.clientY; }
        target = { x: e.clientX, y: e.clientY };
    }, { passive: true });
    const release = () => { target = null; };
    document.documentElement.addEventListener('pointerleave', release);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', syncPlayback);
    reduced.addEventListener('change', () => { playing = !reduced.matches; syncPlayback(); });
    pause.addEventListener('click', () => { playing = !playing; syncPlayback(); });

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            inContact = entry.isIntersecting;
            drawContact();
        }, { rootMargin: '120px 0px' }).observe(document.getElementById('contact'));
    }
    window.addEventListener('resize', resize, { passive: true });
    resize();
    syncPlayback();
    pause.hidden = false;
})();
