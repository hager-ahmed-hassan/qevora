// share.js — the share card, drawn on a canvas so there is no dependency.
// Canvas text shaping handles Arabic in every current browser; we set the
// drawing direction and align each run to the inline start for the locale.

function roundRect(ctx, x, y, w, h, r) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

const FONT_STACK = '"KMR Melange Grotesk", system-ui, -apple-system, "Segoe UI", "Noto Naskh Arabic", "Noto Kufi Arabic", Tahoma, Arial, sans-serif';

/**
 * labels: { brand, tagline, levelLabel, xpText, streakLabel, streakText,
 *           doneLabel, doneText, skillsTitle, skills: [{title, pct, label}],
 *           footer, dir }
 */
export async function drawShareCard(labels) {
    const W = 1080;
    const H = 1350;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const rtl = labels.dir === 'rtl';
    const font = (weight, size) => `${weight} ${size}px ${FONT_STACK}`;

    if (document.fonts && document.fonts.ready) {
        try {
            await document.fonts.ready;
        } catch (err) {
            /* keep going with whatever is loaded */
        }
    }

    ctx.fillStyle = '#f4efec';
    ctx.fillRect(0, 0, W, H);
    roundRect(ctx, 44, 44, W - 88, H - 88, 56);
    ctx.fillStyle = '#fdfcfb';
    ctx.fill();

    const pad = 100;
    const startX = rtl ? W - pad : pad;
    const endX = rtl ? pad : W - pad;
    const align = rtl ? 'right' : 'left';
    ctx.direction = rtl ? 'rtl' : 'ltr';
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';

    // brand
    ctx.fillStyle = '#4d3533';
    ctx.font = font(600, 56);
    ctx.fillText(labels.brand, startX, 180);
    ctx.fillStyle = 'rgba(77,53,51,0.62)';
    ctx.font = font(400, 30);
    ctx.fillText(labels.tagline, startX, 232);

    // level disc
    const cy = 430;
    const cx = rtl ? W - pad - 96 : pad + 96;
    ctx.beginPath();
    ctx.arc(cx, cy, 96, 0, Math.PI * 2);
    ctx.fillStyle = '#4d3533';
    ctx.fill();
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fdfcfb';
    ctx.font = font(600, 88);
    ctx.fillText(labels.levelValue, cx, cy + 30);
    ctx.restore();

    const textX = rtl ? cx - 150 : cx + 150;
    ctx.textAlign = align;
    ctx.fillStyle = '#4d3533';
    ctx.font = font(600, 46);
    ctx.fillText(labels.levelLabel, textX, cy - 10);
    ctx.fillStyle = 'rgba(77,53,51,0.62)';
    ctx.font = font(400, 32);
    ctx.fillText(labels.xpText, textX, cy + 44);

    // xp bar
    const barY = 590;
    const barH = 18;
    const barX = Math.min(startX, endX);
    const barW = Math.abs(endX - startX);
    roundRect(ctx, barX, barY, barW, barH, 9);
    ctx.fillStyle = 'rgba(77,53,51,0.12)';
    ctx.fill();
    const pct = Math.max(0, Math.min(1, labels.pct || 0));
    if (pct > 0.001) {
        const fillW = Math.max(barH, barW * pct);
        const fillX = rtl ? barX + barW - fillW : barX;
        roundRect(ctx, fillX, barY, fillW, barH, 9);
        ctx.fillStyle = '#73a89a';
        ctx.fill();
    }

    // stats
    const statY = 720;
    const stats = [
        { value: labels.xpValue, label: labels.xpLabel },
        { value: labels.streakValue, label: labels.streakLabel },
        { value: labels.doneValue, label: labels.doneLabel },
    ];
    const colW = barW / 3;
    stats.forEach((stat, i) => {
        const colX = rtl ? startX - colW * (i + 0.5) : barX + colW * (i + 0.5);
        ctx.save();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#4d3533';
        ctx.font = font(600, 60);
        ctx.fillText(stat.value, colX, statY);
        ctx.fillStyle = 'rgba(77,53,51,0.62)';
        ctx.font = font(400, 28);
        ctx.fillText(stat.label, colX, statY + 44);
        ctx.restore();
    });

    // skills
    let y = 880;
    ctx.textAlign = align;
    ctx.fillStyle = 'rgba(77,53,51,0.62)';
    ctx.font = font(400, 30);
    ctx.fillText(labels.skillsTitle, startX, y);
    y += 44;
    labels.skills.slice(0, 3).forEach((skill) => {
        ctx.fillStyle = '#4d3533';
        ctx.font = font(600, 38);
        ctx.fillText(skill.title, startX, y + 34);
        ctx.save();
        ctx.textAlign = rtl ? 'left' : 'right';
        ctx.fillStyle = 'rgba(77,53,51,0.62)';
        ctx.font = font(400, 30);
        ctx.fillText(skill.label, endX, y + 34);
        ctx.restore();
        const trackY = y + 54;
        roundRect(ctx, barX, trackY, barW, 12, 6);
        ctx.fillStyle = 'rgba(77,53,51,0.12)';
        ctx.fill();
        const w = Math.max(12, barW * Math.max(0, Math.min(1, skill.pct)));
        roundRect(ctx, rtl ? barX + barW - w : barX, trackY, w, 12, 6);
        ctx.fillStyle = '#73a89a';
        ctx.fill();
        y += 104;
    });

    // footer
    ctx.fillStyle = 'rgba(77,53,51,0.45)';
    ctx.font = font(400, 26);
    ctx.fillText(labels.footer, startX, H - 110);
    ctx.save();
    ctx.textAlign = rtl ? 'left' : 'right';
    ctx.fillText(labels.date, endX, H - 110);
    ctx.restore();

    return canvas.toDataURL('image/png');
}
