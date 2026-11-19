// ==========================================
// 20 TACTICAL SPELLS, ARROWS & WALL/PILLAR RICOCHET ENGINE (js/vtt_projectiles.js)
// ==========================================

window.PROJECTILE_PRESETS = {
    arrow: {
        name: "🏹 Heavy Longbow Arrow",
        color: "#d97706",
        coreColor: "#fef3c7",
        trailColor: "rgba(217, 119, 6, 0.45)",
        speed: 28,
        radius: 5,
        blastRadius: 30,
        style: "arrow",
        sfx: "arrow"
    },
    crossbow: {
        name: "🎯 Armor-Piercing Crossbow Bolt",
        color: "#cbd5e1",
        coreColor: "#ffffff",
        trailColor: "rgba(203, 213, 225, 0.55)",
        speed: 35,
        radius: 5,
        blastRadius: 28,
        style: "arrow",
        sfx: "arrow"
    },
    dagger: {
        name: "🗡️ Returning Silver Dagger",
        color: "#94a3b8",
        coreColor: "#f8fafc",
        trailColor: "rgba(148, 163, 184, 0.5)",
        speed: 26,
        radius: 6,
        blastRadius: 28,
        style: "shard",
        sfx: "arrow"
    },
    axe: {
        name: "🪓 Whirling Throwing Axe",
        color: "#ef4444",
        coreColor: "#e2e8f0",
        trailColor: "rgba(239, 68, 68, 0.45)",
        speed: 22,
        radius: 8,
        blastRadius: 36,
        style: "axe",
        sfx: "arrow"
    },
    spear: {
        name: "🔱 Storm Javelin",
        color: "#38bdf8",
        coreColor: "#fef08a",
        trailColor: "rgba(56, 189, 248, 0.55)",
        speed: 29,
        radius: 6,
        blastRadius: 45,
        style: "arrow",
        sfx: "zap"
    },
    shuriken: {
        name: "⚙️ Shadow Shuriken",
        color: "#64748b",
        coreColor: "#e2e8f0",
        trailColor: "rgba(100, 116, 139, 0.55)",
        speed: 31,
        radius: 6,
        blastRadius: 25,
        style: "axe",
        sfx: "arrow"
    },
    bullet: {
        name: "💥 Blackpowder Musket Shot",
        color: "#fbbf24",
        coreColor: "#ffffff",
        trailColor: "rgba(156, 163, 175, 0.55)",
        speed: 40,
        radius: 4,
        blastRadius: 35,
        style: "orb",
        sfx: "fire"
    },
    fireball: {
        name: "🔥 Fireball (20ft AoE)",
        color: "#f97316",
        coreColor: "#fef08a",
        trailColor: "rgba(234, 88, 12, 0.55)",
        speed: 20,
        radius: 12,
        blastRadius: 115,
        style: "orb",
        sfx: "fire"
    },
    scorching: {
        name: "☄️ Scorching Ray",
        color: "#ef4444",
        coreColor: "#fde047",
        trailColor: "rgba(239, 68, 68, 0.7)",
        speed: 32,
        radius: 7,
        blastRadius: 48,
        style: "bolt",
        sfx: "fire"
    },
    lightning: {
        name: "⚡ Chain Lightning",
        color: "#38bdf8",
        coreColor: "#ffffff",
        trailColor: "rgba(56, 189, 248, 0.75)",
        speed: 35,
        radius: 7,
        blastRadius: 65,
        style: "bolt",
        sfx: "zap"
    },
    eldritch: {
        name: "🔮 Eldritch Blast",
        color: "#a855f7",
        coreColor: "#f3e8ff",
        trailColor: "rgba(168, 85, 247, 0.65)",
        speed: 27,
        radius: 9,
        blastRadius: 50,
        style: "orb",
        sfx: "arcane"
    },
    magic_missile: {
        name: "🌟 Arcane Magic Missile",
        color: "#ec4899",
        coreColor: "#fce7f3",
        trailColor: "rgba(236, 72, 153, 0.65)",
        speed: 28,
        radius: 7,
        blastRadius: 42,
        style: "shard",
        sfx: "arcane"
    },
    frost: {
        name: "❄️ Glacial Ice Lance",
        color: "#60a5fa",
        coreColor: "#eff6ff",
        trailColor: "rgba(147, 197, 253, 0.55)",
        speed: 24,
        radius: 8,
        blastRadius: 75,
        style: "shard",
        sfx: "ice"
    },
    acid: {
        name: "🧪 Vitriolic Acid Glob",
        color: "#84cc16",
        coreColor: "#ecfccb",
        trailColor: "rgba(132, 204, 22, 0.6)",
        speed: 19,
        radius: 10,
        blastRadius: 85,
        style: "orb",
        sfx: "fire"
    },
    poison: {
        name: "🐍 Venomous Poison Spit",
        color: "#22c55e",
        coreColor: "#bbf7d0",
        trailColor: "rgba(34, 197, 94, 0.55)",
        speed: 22,
        radius: 8,
        blastRadius: 60,
        style: "orb",
        sfx: "arcane"
    },
    necrotic: {
        name: "💀 Necrotic Death Bolt",
        color: "#10b981",
        coreColor: "#052e16",
        trailColor: "rgba(16, 185, 129, 0.5)",
        speed: 21,
        radius: 10,
        blastRadius: 65,
        style: "orb",
        sfx: "arcane"
    },
    guiding: {
        name: "☀️ Radiant Guiding Bolt",
        color: "#facc15",
        coreColor: "#ffffff",
        trailColor: "rgba(250, 204, 21, 0.7)",
        speed: 30,
        radius: 9,
        blastRadius: 60,
        style: "bolt",
        sfx: "heal"
    },
    web: {
        name: "🕸️ Entangling Web Shot",
        color: "#cbd5e1",
        coreColor: "#ffffff",
        trailColor: "rgba(203, 213, 225, 0.5)",
        speed: 18,
        radius: 9,
        blastRadius: 95,
        style: "orb",
        sfx: "arrow"
    },
    bomb: {
        name: "💣 Alchemist Smoke Bomb",
        color: "#ef4444",
        coreColor: "#fca5a5",
        trailColor: "rgba(239, 68, 68, 0.5)",
        speed: 17,
        radius: 9,
        blastRadius: 100,
        style: "orb",
        sfx: "fire"
    },
    heal: {
        name: "💚 Restoration Pulse",
        color: "#34d399",
        coreColor: "#d1fae5",
        trailColor: "rgba(52, 211, 153, 0.55)",
        speed: 18,
        radius: 10,
        blastRadius: 70,
        style: "orb",
        sfx: "heal"
    }
};

window.activeProjectiles = [];
window.activeParticles = [];
window.activeShockwaves = [];
window.floatingTexts = [];

window.aimState = {
    active: false,
    preset: "arrow",
    autoRicochet: true,
    maxBounces: 4,
    requireDmRoll: true,
    waypoints: [],
    cursorPt: null,
    targetTokenId: null
};

window.pendingSpellCast = null;

window.playSpellSfx = function(type, phase = 'cast') {
    try {
        const ctx = window.sharedAudioCtx || window.audioCtx || new (window.AudioContext || window.webkitAudioContext)();
        window.sharedAudioCtx = ctx;
        if (ctx.state === 'suspended') ctx.resume().catch(() => {});
        const now = ctx.currentTime;

        if (phase === 'bounce') {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(680, now);
            osc.frequency.exponentialRampToValueAtTime(1420, now + 0.08);
            g.gain.setValueAtTime(0.09, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.09);
            return;
        }

        if (phase === 'miss') {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(420, now);
            osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
            g.gain.setValueAtTime(0.08, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.24);
            return;
        }

        if (type === 'fire') {
            const bufSize = Math.floor(ctx.sampleRate * (phase === 'hit' ? 0.45 : 0.22));
            const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
            const out = noiseBuf.getChannelData(0);
            for (let i = 0; i < bufSize; i++) out[i] = Math.random() * 2 - 1;

            const src = ctx.createBufferSource();
            src.buffer = noiseBuf;
            const filter = ctx.createBiquadFilter();
            filter.type = 'lowpass';
            filter.frequency.setValueAtTime(phase === 'hit' ? 380 : 900, now);
            filter.frequency.exponentialRampToValueAtTime(110, now + (phase === 'hit' ? 0.44 : 0.20));

            const g = ctx.createGain();
            g.gain.setValueAtTime(phase === 'hit' ? 0.18 : 0.08, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + (phase === 'hit' ? 0.44 : 0.21));
            src.connect(filter); filter.connect(g); g.connect(ctx.destination);
            src.start(now);
        } else if (type === 'zap') {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = 'sawtooth';
            osc.frequency.setValueAtTime(phase === 'hit' ? 920 : 540, now);
            osc.frequency.exponentialRampToValueAtTime(120, now + 0.18);
            g.gain.setValueAtTime(0.10, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.20);
        } else {
            const osc = ctx.createOscillator();
            const g = ctx.createGain();
            osc.type = type === 'heal' ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(type === 'heal' ? 523.25 : 320, now);
            osc.frequency.exponentialRampToValueAtTime(type === 'heal' ? 1046.5 : 160, now + 0.20);
            g.gain.setValueAtTime(0.09, now);
            g.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
            osc.connect(g); g.connect(ctx.destination);
            osc.start(now); osc.stop(now + 0.22);
        }
    } catch (e) {}
};

window.computeWallRicochetPath = function(startPt, aimPt, maxBounces = 4) {
    const obstacles = window.getObstacleSegments ? window.getObstacleSegments() : [];
    if (obstacles.length === 0) return [startPt, aimPt];

    const pts = [startPt];
    let cur = { x: startPt.x, y: startPt.y };
    let dx = aimPt.x - startPt.x;
    let dy = aimPt.y - startPt.y;
    let remainingDist = Math.hypot(dx, dy);
    if (remainingDist < 5) return [startPt, aimPt];
    dx /= remainingDist;
    dy /= remainingDist;

    remainingDist = Math.max(remainingDist, 850);

    for (let bounce = 0; bounce <= maxBounces; bounce++) {
        let closestT = remainingDist;
        let hitWall = null;
        let hitPt = null;

        for (let i = 0; i < obstacles.length; i++) {
            const w = obstacles[i];
            const s_dx = w.x2 - w.x1;
            const s_dy = w.y2 - w.y1;
            const denom = s_dx * dy - s_dy * dx;
            if (Math.abs(denom) < 1e-6) continue;

            const u = (dx * (w.y1 - cur.y) + dy * (cur.x - w.x1)) / denom;
            if (u < 0 || u > 1) continue;

            const t = Math.abs(dx) > Math.abs(dy)
                ? (w.x1 + s_dx * u - cur.x) / dx
                : (w.y1 + s_dy * u - cur.y) / dy;

            if (t > 3.0 && t < closestT) {
                closestT = t;
                hitWall = w;
                hitPt = { x: cur.x + dx * t, y: cur.y + dy * t };
            }
        }

        if (hitWall && hitPt && bounce < maxBounces) {
            pts.push(hitPt);
            remainingDist -= closestT;
            const wx = hitWall.x2 - hitWall.x1;
            const wy = hitWall.y2 - hitWall.y1;
            const wLen = Math.hypot(wx, wy) || 1;
            const nx = -wy / wLen;
            const ny = wx / wLen;

            const dot = dx * nx + dy * ny;
            dx = dx - 2 * dot * nx;
            dy = dy - 2 * dot * ny;
            cur = { x: hitPt.x + dx * 2, y: hitPt.y + dy * 2 };
        } else {
            pts.push({
                x: cur.x + dx * Math.min(remainingDist, closestT),
                y: cur.y + dy * Math.min(remainingDist, closestT)
            });
            break;
        }
    }
    return pts;
};

window.getTokenCenterAtPoint = function(mx, my) {
    const tokens = document.querySelectorAll('#token-layer .asset-item');
    for (const el of tokens) {
        if (el.classList.contains('is-hidden') && !window.isDM) continue;
        const tId = el.id.replace('map-token-', '');
        const a = window.mapAssets[tId];
        if (a && a.blocksLight) continue;
        const w = parseFloat(el.style.width) || 100;
        const h = parseFloat(el.style.height) || 100;
        const left = parseFloat(el.style.left) || 0;
        const top = parseFloat(el.style.top) || 0;
        if (Math.hypot(mx - left, my - top) <= Math.max(w, h) * 0.5) {
            return { id: tId, x: left, y: top, name: el.querySelector('.token-map-label')?.textContent || 'Target' };
        }
    }
    return null;
};

window.spawnProjectileAnimation = function(payload, broadcast = false) {
    if (!payload || !Array.isArray(payload.path) || payload.path.length < 2) return;

    if (broadcast && window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'vtt_projectile_fire',
            userId: window.myId,
            payload: payload,
            ts: Date.now()
        }));
    }

    const preset = window.PROJECTILE_PRESETS[payload.preset] || window.PROJECTILE_PRESETS.fireball;
    const path = payload.path.map(p => ({ x: p.x, y: p.y }));
    const outcome = payload.outcome || 'hit';

    if (outcome === 'miss') {
        const last = path[path.length - 1];
        const prev = path[path.length - 2];
        const ang = Math.atan2(last.y - prev.y, last.x - prev.x) + (Math.random() < 0.5 ? 0.42 : -0.42);
        const dist = Math.hypot(last.x - prev.x, last.y - prev.y);
        path[path.length - 1] = {
            x: prev.x + Math.cos(ang) * (dist * 0.85),
            y: prev.y + Math.sin(ang) * (dist * 0.85)
        };
    }

    window.playSpellSfx(preset.sfx, 'cast');

    window.activeProjectiles.push({
        presetKey: payload.preset,
        preset,
        path,
        segIndex: 0,
        x: path[0].x,
        y: path[0].y,
        angle: Math.atan2(path[1].y - path[0].y, path[1].x - path[0].x),
        spin: 0,
        trail: [{ x: path[0].x, y: path[0].y }],
        outcome,
        rollText: payload.rollText || '',
        casterName: payload.casterName || 'Caster'
    });
};

function triggerImpactExplosion(proj) {
    const { x, y, preset, outcome, rollText } = proj;
    const isCrit = outcome === 'crit';
    const isMiss = outcome === 'miss';

    window.playSpellSfx(preset.sfx, isMiss ? 'miss' : 'hit');

    const count = isMiss ? 14 : (isCrit ? 85 : 48);
    const speedMult = isCrit ? 2.1 : (isMiss ? 0.6 : 1.2);

    for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (Math.random() * 6 + 1.5) * speedMult;
        window.activeParticles.push({
            x, y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd,
            size: Math.random() * (isCrit ? 7 : 5) + 2,
            color: (i % 3 === 0) ? preset.coreColor : (isCrit && i % 2 === 0 ? '#fbbf24' : preset.color),
            alpha: 1.0,
            decay: Math.random() * 0.025 + 0.015
        });
    }

    if (!isMiss) {
        window.activeShockwaves.push({
            x, y,
            radius: 8,
            maxRadius: preset.blastRadius * (isCrit ? 1.45 : 1.0),
            color: isCrit ? '#fbbf24' : preset.color,
            alpha: 0.9
        });
    }

    const label = isCrit
        ? `💥 CRIT! ${rollText}`
        : (isMiss ? `💨 MISS! ${rollText}` : `🎯 HIT! ${rollText}`);
    const labelColor = isCrit ? '#fbbf24' : (isMiss ? '#94a3b8' : '#10b981');

    window.floatingTexts.push({
        x, y: y - 15,
        text: label,
        color: labelColor,
        alpha: 1.0,
        vy: -1.2
    });

    if (isCrit && window.triggerFireworks) window.triggerFireworks();
}

function renderProjectilesFrame() {
    requestAnimationFrame(renderProjectilesFrame);

    const rpgView = document.getElementById('rpg-view');
    if (!rpgView || rpgView.style.display === 'none') return;

    const mapLayer = document.getElementById('vtt-map-layer');
    if (!mapLayer) return;

    let pCanvas = document.getElementById('vtt-projectiles-canvas');
    if (!pCanvas) {
        pCanvas = document.createElement('canvas');
        pCanvas.id = 'vtt-projectiles-canvas';
        pCanvas.width = window.mapWidth || 2000;
        pCanvas.height = window.mapHeight || 1400;
        pCanvas.style.cssText = 'position:absolute; top:0; left:0; width:100%; height:100%; pointer-events:none; z-index:18;';
        mapLayer.appendChild(pCanvas);
    }

    const w = window.mapWidth || 2000;
    const h = window.mapHeight || 1400;
    if (pCanvas.width !== w || pCanvas.height !== h) {
        pCanvas.width = w;
        pCanvas.height = h;
    }

    const ctx = pCanvas.getContext('2d');
    ctx.clearRect(0, 0, w, h);

    if (window.aimState.active && window.aimState.waypoints.length > 0) {
        const preset = window.PROJECTILE_PRESETS[window.aimState.preset] || window.PROJECTILE_PRESETS.fireball;
        let previewPts = [...window.aimState.waypoints];

        if (window.aimState.cursorPt) {
            if (window.aimState.autoRicochet && previewPts.length === 1) {
                previewPts = window.computeWallRicochetPath(
                    previewPts[0],
                    window.aimState.cursorPt,
                    window.aimState.maxBounces
                );
            } else {
                previewPts.push(window.aimState.cursorPt);
            }
        }

        ctx.save();
        ctx.lineWidth = 3;
        ctx.strokeStyle = preset.color;
        ctx.setLineDash([10, 6]);
        ctx.beginPath();
        ctx.moveTo(previewPts[0].x, previewPts[0].y);
        for (let i = 1; i < previewPts.length; i++) {
            ctx.lineTo(previewPts[i].x, previewPts[i].y);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        previewPts.forEach((pt, idx) => {
            ctx.fillStyle = idx === 0 ? '#10b981' : (idx === previewPts.length - 1 ? preset.color : '#fbbf24');
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, idx === previewPts.length - 1 ? 7 : 5, 0, Math.PI * 2);
            ctx.fill();
        });

        const endPt = previewPts[previewPts.length - 1];
        if (endPt && preset.blastRadius > 40) {
            ctx.strokeStyle = preset.color;
            ctx.fillStyle = preset.trailColor.replace(/[\d.]+\)$/, '0.14)');
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(endPt.x, endPt.y, preset.blastRadius, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
        }
        ctx.restore();
    }

    for (let i = window.activeProjectiles.length - 1; i >= 0; i--) {
        const p = window.activeProjectiles[i];
        const target = p.path[p.segIndex + 1];
        if (!target) {
            triggerImpactExplosion(p);
            window.activeProjectiles.splice(i, 1);
            continue;
        }

        const dx = target.x - p.x;
        const dy = target.y - p.y;
        const dist = Math.hypot(dx, dy);
        p.angle = Math.atan2(dy, dx);
        p.spin = (p.spin || 0) + 0.45;
        const speed = p.preset.speed * (p.outcome === 'crit' ? 1.25 : 1.0);

        if (dist <= speed) {
            p.x = target.x;
            p.y = target.y;
            p.trail.push({ x: p.x, y: p.y });
            p.segIndex++;

            if (p.segIndex + 1 < p.path.length) {
                window.playSpellSfx(p.preset.sfx, 'bounce');
                for (let s = 0; s < 14; s++) {
                    const a = Math.random() * Math.PI * 2;
                    window.activeParticles.push({
                        x: p.x, y: p.y,
                        vx: Math.cos(a) * 4,
                        vy: Math.sin(a) * 4,
                        size: 3,
                        color: '#fbbf24',
                        alpha: 1,
                        decay: 0.05
                    });
                }
            }
        } else {
            p.x += (dx / dist) * speed;
            p.y += (dy / dist) * speed;
            p.trail.push({ x: p.x, y: p.y });
            if (p.trail.length > 14) p.trail.shift();

            window.activeParticles.push({
                x: p.x + (Math.random() - 0.5) * 6,
                y: p.y + (Math.random() - 0.5) * 6,
                vx: (Math.random() - 0.5) * 1.4,
                vy: (Math.random() - 0.5) * 1.4,
                size: Math.random() * 3.5 + 1.2,
                color: p.preset.color,
                alpha: 0.85,
                decay: 0.05
            });
        }

        ctx.save();
        if (p.preset.style === 'bolt') {
            ctx.strokeStyle = p.preset.coreColor;
            ctx.shadowColor = p.preset.color;
            ctx.shadowBlur = 16;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            ctx.moveTo(p.trail[0].x, p.trail[0].y);
            for (let t = 1; t < p.trail.length; t++) {
                const jitterX = (Math.random() - 0.5) * 12;
                const jitterY = (Math.random() - 0.5) * 12;
                ctx.lineTo(p.trail[t].x + jitterX, p.trail[t].y + jitterY);
            }
            ctx.stroke();
        } else {
            for (let t = 0; t < p.trail.length; t++) {
                const ratio = (t + 1) / p.trail.length;
                ctx.fillStyle = p.preset.trailColor;
                ctx.beginPath();
                ctx.arc(p.trail[t].x, p.trail[t].y, p.preset.radius * ratio * 0.85, 0, Math.PI * 2);
                ctx.fill();
            }
        }

        ctx.translate(p.x, p.y);
        ctx.rotate(p.preset.style === 'axe' ? p.spin : (p.angle || 0));
        ctx.shadowColor = p.outcome === 'crit' ? '#fbbf24' : p.preset.color;
        ctx.shadowBlur = 16;

        if (p.preset.style === 'arrow') {
            ctx.strokeStyle = p.preset.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-18, 0);
            ctx.lineTo(10, 0);
            ctx.stroke();

            ctx.fillStyle = p.preset.coreColor;
            ctx.beginPath();
            ctx.moveTo(16, 0);
            ctx.lineTo(5, -5);
            ctx.lineTo(5, 5);
            ctx.closePath();
            ctx.fill();
        } else if (p.preset.style === 'axe') {
            ctx.strokeStyle = p.preset.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(-10, -10);
            ctx.lineTo(10, 10);
            ctx.stroke();
            ctx.fillStyle = p.preset.coreColor;
            ctx.beginPath();
            ctx.arc(6, -6, 7, -Math.PI * 0.7, Math.PI * 0.3);
            ctx.fill();
        } else if (p.preset.style === 'shard') {
            ctx.fillStyle = p.preset.coreColor;
            ctx.beginPath();
            ctx.moveTo(14, 0);
            ctx.lineTo(0, -6);
            ctx.lineTo(-12, 0);
            ctx.lineTo(0, 6);
            ctx.closePath();
            ctx.fill();
        } else {
            ctx.fillStyle = p.preset.coreColor;
            ctx.beginPath();
            ctx.arc(0, 0, p.preset.radius * (p.outcome === 'crit' ? 1.3 : 1.0), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();
    }

    for (let i = window.activeShockwaves.length - 1; i >= 0; i--) {
        const sw = window.activeShockwaves[i];
        sw.radius += (sw.maxRadius - sw.radius) * 0.16;
        sw.alpha -= 0.035;
        if (sw.alpha <= 0.01) {
            window.activeShockwaves.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.strokeStyle = sw.color;
        ctx.globalAlpha = Math.max(0, sw.alpha);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }

    for (let i = window.activeParticles.length - 1; i >= 0; i--) {
        const pt = window.activeParticles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.alpha -= pt.decay;
        if (pt.alpha <= 0.01) {
            window.activeParticles.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, pt.alpha);
        ctx.fillStyle = pt.color;
        ctx.shadowColor = pt.color;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
    }

    for (let i = window.floatingTexts.length - 1; i >= 0; i--) {
        const ft = window.floatingTexts[i];
        ft.y += ft.vy;
        ft.alpha -= 0.014;
        if (ft.alpha <= 0.01) {
            window.floatingTexts.splice(i, 1);
            continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, ft.alpha);
        ctx.font = "900 18px 'Cinzel', 'Nunito', sans-serif";
        ctx.textAlign = "center";
        ctx.fillStyle = "#000";
        ctx.fillText(ft.text, ft.x + 2, ft.y + 2);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
    }
}

window.evaluateSpellDiceRoll = function(formula = "1d20+5", targetDc = 13) {
    const clean = String(formula || "1d20").toLowerCase().replace(/\s+/g, '');
    const match = clean.match(/^(\d*)d(\d+)([+-]\d+)?$/);
    const count = match ? (parseInt(match[1], 10) || 1) : 1;
    const sides = match ? (parseInt(match[2], 10) || 20) : 20;
    const mod = (match && match[3]) ? parseInt(match[3], 10) : 0;

    const results = [];
    for (let i = 0; i < count; i++) {
        results.push(Math.floor(Math.random() * sides) + 1);
    }
    const natSum = results.reduce((a, b) => a + b, 0);
    const total = natSum + mod;

    let outcome = 'hit';
    if (sides === 20 && results[0] === 20) outcome = 'crit';
    else if (sides === 20 && results[0] === 1) outcome = 'miss';
    else if (sides === 100) {
        outcome = results[0] <= 5 ? 'crit' : (results[0] <= targetDc ? 'hit' : 'miss');
    } else {
        if (results.includes(sides) && total >= targetDc) outcome = 'crit';
        else if (total >= targetDc) outcome = 'hit';
        else outcome = 'miss';
    }

    const modStr = mod !== 0 ? (mod > 0 ? `+${mod}` : `${mod}`) : '';
    const rollText = `${total} (DC ${targetDc})`;

    return { count, sides, mod, modStr, results, total, targetDc, outcome, rollText };
};

window.executeRiggedRollAndFire = function(castReq) {
    const evalRes = window.evaluateSpellDiceRoll(castReq.formula, castReq.dc);
    const preset = window.PROJECTILE_PRESETS[castReq.preset] || window.PROJECTILE_PRESETS.fireball;

    if (window.animateDiceRoll2D) {
        window.animateDiceRoll2D(evalRes.results, 'd' + evalRes.sides);
    }
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'dice_roll',
            userId: window.myId,
            results: evalRes.results,
            type: 'd' + evalRes.sides
        }));
    }

    const badgeColor = evalRes.outcome === 'crit' ? '#fbbf24' : (evalRes.outcome === 'hit' ? '#10b981' : '#ef4444');
    const chatHtml = `
        <div style="background:rgba(0,0,0,0.4); border:1px solid var(--border-color); border-left:4px solid ${badgeColor}; padding:8px 12px; border-radius:6px; margin-top:4px;">
            <div style="font-size:11px; color:var(--text-muted); text-transform:uppercase;">${preset.name} (${castReq.formula} vs DC/AC ${castReq.dc})</div>
            <div style="font-size:14px; margin-top:4px;">Rolled [${evalRes.results.join(', ')}]${evalRes.modStr} = <strong style="color:${badgeColor}; font-size:16px;">${evalRes.total} (${evalRes.outcome.toUpperCase()}!)</strong></div>
        </div>
    `;
    if (window.addChatLine) window.addChatLine(castReq.casterName, chatHtml, 'dice', localStorage.getItem('appAvatar'));
    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'dice_chat_message',
            userId: window.myId,
            username: castReq.casterName,
            text: chatHtml,
            avatar: localStorage.getItem('appAvatar')
        }));
    }

    setTimeout(() => {
        window.spawnProjectileAnimation({
            preset: castReq.preset,
            path: castReq.path,
            outcome: evalRes.outcome,
            rollText: evalRes.rollText,
            casterName: castReq.casterName
        }, true);
    }, 450);
};

window.showSpellModalPrompt = function(htmlContent) {
    let modal = document.getElementById('vtt-spell-roll-modal');
    const rpgView = document.getElementById('rpg-view') || document.body;
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'vtt-spell-roll-modal';
        modal.className = 'panel glass-panel';
        modal.style.cssText = 'position:fixed; top:110px; left:50%; transform:translateX(-50%); z-index:9999; min-width:340px; padding:14px 18px; border:1px solid var(--accent-main); box-shadow:0 16px 40px rgba(0,0,0,0.85); display:flex; flex-direction:column; gap:10px;';
        rpgView.appendChild(modal);
    }
    modal.innerHTML = htmlContent;
    modal.style.display = 'flex';
};

window.hideSpellModalPrompt = function() {
    const modal = document.getElementById('vtt-spell-roll-modal');
    if (modal) modal.style.display = 'none';
};

window.lockInTrajectoryRequest = function() {
    let finalPath = [...window.aimState.waypoints];
    if (finalPath.length < 2 && window.aimState.cursorPt) {
        finalPath.push(window.aimState.cursorPt);
    }
    if (finalPath.length < 2) {
        alert("Click a start point (or token) and at least one target/bounce point on the map first!");
        return;
    }

    const casterName = document.querySelector('#dynamic-sheet-container input[data-key="name"]')?.value ||
                       document.getElementById('display-username')?.textContent || 'Adventurer';

    const castData = {
        castId: 'cast-' + Date.now(),
        casterId: window.myId,
        casterName,
        preset: window.aimState.preset,
        path: finalPath,
        formula: document.getElementById('spell-default-formula')?.value || '1d20+5',
        dc: parseInt(document.getElementById('spell-default-dc')?.value, 10) || 14
    };

    window.aimState.waypoints = [];
    window.aimState.cursorPt = null;

    if (window.aimState.requireDmRoll && !window.isDM && window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'vtt_spell_request_dm',
            userId: window.myId,
            castData
        }));
        window.showSpellModalPrompt(`
            <div style="font-size:13px; font-weight:bold; color:var(--accent-main);">⏳ Awaiting DM Roll Designation...</div>
            <div style="font-size:12px; color:var(--text-muted);">The DM is setting the target DC / dice check for your <strong>${window.PROJECTILE_PRESETS[castData.preset].name}</strong>.</div>
            <button type="button" class="outline-btn kokonut-btn" style="padding:5px 10px; font-size:11px;" onclick="window.hideSpellModalPrompt()">Cancel</button>
        `);
    } else {
        window.executeRiggedRollAndFire(castData);
    }
};

window.initProjectileCasterUI = function() {
    const toolsBar = document.querySelector('.canvas-tools');
    if (toolsBar && !document.getElementById('spell-aim-tool')) {
        const castBtn = document.createElement('button');
        castBtn.id = 'spell-aim-tool';
        castBtn.className = 'tool-btn kokonut-btn';
        castBtn.title = 'Cast Spell / Shoot Ricochet Arrow';
        castBtn.innerHTML = '✨';
        castBtn.onclick = () => {
            window.setTool('spell');
            window.aimState.active = true;
            window.aimState.waypoints = [];
            const bar = document.getElementById('vtt-spell-caster-bar');
            if (bar) bar.style.display = 'flex';
        };
        toolsBar.insertBefore(castBtn, document.getElementById('clear-canvas-btn'));
    }

    const rpgView = document.getElementById('rpg-view');
    if (rpgView && !document.getElementById('vtt-spell-caster-bar')) {
        let optionsHtml = '';
        Object.entries(window.PROJECTILE_PRESETS).forEach(([k, v]) => {
            optionsHtml += `<option value="${k}">${v.name}</option>`;
        });

        const bar = document.createElement('div');
        bar.id = 'vtt-spell-caster-bar';
        bar.className = 'panel glass-panel';
        bar.style.cssText = 'display:none; position:absolute; top:66px; left:50%; transform:translateX(-50%); z-index:160; align-items:center; gap:8px; padding:8px 14px; border-radius:10px; border:1px solid var(--accent-main); flex-wrap:wrap; box-shadow:0 12px 32px rgba(0,0,0,0.75);';
        bar.innerHTML = `
            <select id="spell-preset-select" class="config-select kokonut-select" style="padding:4px 8px !important; font-size:12px !important; width:auto;">
                ${optionsHtml}
            </select>
            <label style="display:flex; align-items:center; gap:4px; font-size:11px; color:var(--text-main); cursor:pointer;" title="Automatically ricochet off Walls, Pillars, Trees & Void Crystals!">
                <input type="checkbox" id="spell-auto-ricochet" checked style="accent-color:var(--accent-main);">
                🎱 Ricochet (Walls & Pillars)
            </label>
            <div style="display:flex; align-items:center; gap:4px; background:rgba(0,0,0,0.4); padding:2px 6px; border-radius:6px; border:1px solid var(--border-color);">
                <span style="font-size:10px; color:var(--text-muted);">Roll:</span>
                <input type="text" id="spell-default-formula" class="kokonut-input" value="1d20+5" style="width:58px; padding:2px 4px; font-size:11px; text-align:center; border:none !important; background:transparent !important;">
                <span style="font-size:10px; color:var(--text-muted);">DC/AC:</span>
                <input type="number" id="spell-default-dc" class="kokonut-input" value="14" style="width:38px; padding:2px 4px; font-size:11px; text-align:center; border:none !important; background:transparent !important;">
            </div>
            <label style="display:flex; align-items:center; gap:4px; font-size:11px; color:#fbbf24; cursor:pointer;" title="Let the DM designate the dice roll & DC before firing">
                <input type="checkbox" id="spell-ask-dm-toggle" checked style="accent-color:#fbbf24;">
                👑 DM Sets Roll
            </label>
            <button type="button" id="spell-fire-btn" class="primary-btn glow-btn kokonut-btn" style="padding:5px 12px; font-size:11.5px;">🚀 Lock & Roll (Enter)</button>
            <button type="button" id="spell-clear-pts-btn" class="secondary-btn kokonut-btn" style="padding:5px 8px; font-size:11px;" title="Reset Waypoints">↺</button>
            <button type="button" id="spell-close-bar-btn" class="outline-btn kokonut-btn" style="padding:5px 8px; font-size:11px; color:var(--accent-alert); border-color:var(--accent-alert);">✕</button>
        `;
        rpgView.appendChild(bar);

        document.getElementById('spell-preset-select')?.addEventListener('change', (e) => {
            window.aimState.preset = e.target.value;
        });
        document.getElementById('spell-auto-ricochet')?.addEventListener('change', (e) => {
            window.aimState.autoRicochet = e.target.checked;
        });
        document.getElementById('spell-ask-dm-toggle')?.addEventListener('change', (e) => {
            window.aimState.requireDmRoll = e.target.checked;
        });
        document.getElementById('spell-fire-btn')?.addEventListener('click', () => window.lockInTrajectoryRequest());
        document.getElementById('spell-clear-pts-btn')?.addEventListener('click', () => {
            window.aimState.waypoints = [];
        });
        document.getElementById('spell-close-bar-btn')?.addEventListener('click', () => {
            window.aimState.active = false;
            window.aimState.waypoints = [];
            bar.style.display = 'none';
            window.setTool('selector');
        });
    }

    const mapLayer = document.getElementById('vtt-map-layer');
    if (mapLayer && !mapLayer.dataset.projectilesBound) {
        mapLayer.dataset.projectilesBound = '1';

        const getMapPt = (e) => {
            const rect = mapLayer.getBoundingClientRect();
            return {
                x: (e.clientX - rect.left) / (window.currentZoom || 1),
                y: (e.clientY - rect.top) / (window.currentZoom || 1)
            };
        };

        mapLayer.addEventListener('mousedown', (e) => {
            if (!window.aimState.active || window.currentTool !== 'spell') return;
            if (e.button === 2) {
                e.preventDefault();
                window.lockInTrajectoryRequest();
                return;
            }
            if (e.button !== 0) return;

            const pt = getMapPt(e);
            const hitTok = window.getTokenCenterAtPoint(pt.x, pt.y);
            const snapPt = hitTok ? { x: hitTok.x, y: hitTok.y } : pt;

            if (window.aimState.waypoints.length === 0) {
                window.aimState.waypoints.push(snapPt);
            } else if (window.aimState.autoRicochet && !e.shiftKey) {
                window.aimState.waypoints = window.computeWallRicochetPath(
                    window.aimState.waypoints[0],
                    snapPt,
                    window.aimState.maxBounces
                );
            } else {
                window.aimState.waypoints.push(snapPt);
            }
            e.stopPropagation();
        }, true);

        mapLayer.addEventListener('mousemove', (e) => {
            if (!window.aimState.active || window.currentTool !== 'spell') return;
            window.aimState.cursorPt = getMapPt(e);
        });
    }

    document.addEventListener('keydown', (e) => {
        if (window.aimState.active && window.currentTool === 'spell' && e.key === 'Enter') {
            e.preventDefault();
            window.lockInTrajectoryRequest();
        }
    });

    if (window.socket && !window.socket._projectileListenerBound) {
        window.socket._projectileListenerBound = true;
        window.socket.addEventListener('message', (ev) => {
            try {
                const data = JSON.parse(ev.data);
                if (data.action === 'vtt_projectile_fire' && data.userId !== window.myId && data.payload) {
                    window.spawnProjectileAnimation(data.payload, false);
                } else if (data.action === 'vtt_spell_request_dm' && window.isDM && data.castData) {
                    const c = data.castData;
                    const pName = window.PROJECTILE_PRESETS[c.preset]?.name || c.preset;
                    window.pendingSpellCast = c;
                    window.showSpellModalPrompt(`
                        <div style="font-size:13px; font-weight:bold; color:#fbbf24;">👑 DM Roll Designation — ${c.casterName} wants to cast ${pName}</div>
                        <div style="display:flex; gap:8px; align-items:center;">
                            <label style="font-size:11px; color:var(--text-muted);">Dice Check:</label>
                            <input type="text" id="dm-desig-formula" class="kokonut-input" value="${c.formula || '1d20+5'}" style="width:85px; padding:4px 8px; font-size:12px;">
                            <label style="font-size:11px; color:var(--text-muted);">Target DC/AC:</label>
                            <input type="number" id="dm-desig-dc" class="kokonut-input" value="${c.dc || 14}" style="width:60px; padding:4px 8px; font-size:12px;">
                        </div>
                        <div style="display:flex; gap:8px;">
                            <button type="button" class="primary-btn glow-btn kokonut-btn" style="flex:1; padding:6px;" onclick="window.dmApproveSpellRoll(false)">🎲 Require Player Roll</button>
                            <button type="button" class="secondary-btn kokonut-btn" style="flex:1; padding:6px;" onclick="window.dmApproveSpellRoll(true)">⚡ Auto-Hit (No Roll)</button>
                            <button type="button" class="outline-btn kokonut-btn" style="padding:6px 10px; color:var(--accent-alert); border-color:var(--accent-alert);" onclick="window.hideSpellModalPrompt()">✕</button>
                        </div>
                    `);
                } else if (data.action === 'vtt_spell_dm_approved' && data.targetCasterId === window.myId && data.castData) {
                    const c = data.castData;
                    window.pendingSpellCast = c;
                    if (data.autoHit) {
                        window.hideSpellModalPrompt();
                        window.spawnProjectileAnimation({
                            preset: c.preset,
                            path: c.path,
                            outcome: 'hit',
                            rollText: 'DM Auto-Hit',
                            casterName: c.casterName
                        }, true);
                    } else {
                        const pName = window.PROJECTILE_PRESETS[c.preset]?.name || c.preset;
                        window.showSpellModalPrompt(`
                            <div style="font-size:13px; font-weight:bold; color:var(--accent-main);">🎲 DM Designated Roll for ${pName}!</div>
                            <div style="font-size:12px; color:var(--text-main);">Roll <strong>${c.formula}</strong> against <strong>DC/AC ${c.dc}</strong> to fire your trajectory!</div>
                            <button type="button" class="primary-btn glow-btn kokonut-btn" style="padding:8px 14px; font-size:13px;" onclick="window.hideSpellModalPrompt(); window.executeRiggedRollAndFire(window.pendingSpellCast);">🎲 Roll ${c.formula} & Fire!</button>
                        `);
                    }
                }
            } catch (e) {}
        });
    }
};

window.dmApproveSpellRoll = function(autoHit = false) {
    if (!window.pendingSpellCast) return;
    const c = window.pendingSpellCast;
    c.formula = document.getElementById('dm-desig-formula')?.value || c.formula || '1d20+5';
    c.dc = parseInt(document.getElementById('dm-desig-dc')?.value, 10) || c.dc || 14;
    window.hideSpellModalPrompt();

    if (window.socket && window.socket.readyState === WebSocket.OPEN) {
        window.socket.send(JSON.stringify({
            action: 'vtt_spell_dm_approved',
            userId: window.myId,
            targetCasterId: c.casterId,
            autoHit,
            castData: c
        }));
    }
};

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(window.initProjectileCasterUI, 400);
    requestAnimationFrame(renderProjectilesFrame);
});