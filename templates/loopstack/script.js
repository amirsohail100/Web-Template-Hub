document.addEventListener('DOMContentLoaded', () => {
    const logoText = document.querySelector('.footer-logo-text');

    if (logoText) {
        const text = logoText.textContent.trim();
        logoText.innerHTML = '';

        [...text].forEach((char, index) => {
            const wrapper = document.createElement('span');
            wrapper.className = 'letter-wrapper';

            const inner = document.createElement('span');
            inner.textContent = char === ' ' ? ' ' : char;
            inner.className = 'letter-inner';

            inner.style.animationDelay = `${index * 0.09}s`;

            wrapper.appendChild(inner);
            logoText.appendChild(wrapper);
        });
    }

    const heroTitle = document.querySelector('.hero-title');
    if (heroTitle) {
        const text = heroTitle.innerHTML;
        const parts = text.split(/(\s+|<br\s*\/?>)/i);
        heroTitle.innerHTML = '';

        let wordIndex = 0;
        parts.forEach(part => {
            if (part.trim() === '') {
                heroTitle.appendChild(document.createTextNode(' '));
            } else if (part.toLowerCase().startsWith('<br')) {
                heroTitle.appendChild(document.createElement('br'));
            } else {
                const wrapper = document.createElement('span');
                wrapper.className = 'word-wrapper';

                const inner = document.createElement('span');
                inner.className = 'word-inner';
                inner.textContent = part;

                inner.style.animationDelay = `${wordIndex * 0.1}s`;
                wordIndex++;

                wrapper.appendChild(inner);
                heroTitle.appendChild(wrapper);
            }
        });
    }

    const glassCard = document.getElementById('glass-card');
    const cursorRing = document.getElementById('cursor-ring');

    if (glassCard && cursorRing) {
        let mouseX = window.innerWidth / 2;
        let mouseY = window.innerHeight / 2;

        let cardX = mouseX;
        let cardY = mouseY;

        let ringX = mouseX;
        let ringY = mouseY;

        let isFirstMove = true;
        let scale = 0;
        let targetScale = 0;
        let isHoveringBtn = false;

        document.addEventListener('mousemove', (e) => {
            mouseX = e.clientX;
            mouseY = e.clientY;

            if (isFirstMove) {
                cardX = mouseX;
                cardY = mouseY;
                ringX = mouseX;
                ringY = mouseY;
                isFirstMove = false;
                glassCard.classList.add('active');
                cursorRing.classList.add('active');
            }

            if (!isHoveringBtn) {
                targetScale = 1;
            }
        });

        document.addEventListener('mouseleave', () => {
            targetScale = 0;
        });

        document.addEventListener('mouseenter', () => {
            if (!isHoveringBtn) {
                targetScale = 1;
            }
        });

        const heroBtn = document.querySelector('.hero-btn');
        if (heroBtn) {
            heroBtn.addEventListener('mouseenter', () => {
                isHoveringBtn = true;
                targetScale = 0;
                cursorRing.classList.add('expanded');
            });
            heroBtn.addEventListener('mouseleave', () => {
                isHoveringBtn = false;
                targetScale = 1;
                cursorRing.classList.remove('expanded');
            });
        }

        const updatePhysics = () => {
            cardX += (mouseX - cardX) * 0.08;
            cardY += (mouseY - cardY) * 0.08;

            ringX = mouseX;
            ringY = mouseY;

            scale += (targetScale - scale) * 0.15;

            const currentRingScale = cursorRing.classList.contains('expanded') ? 1.6 * scale : scale;

            glassCard.style.transform = `translate3d(${cardX}px, ${cardY}px, 0) translate(-50%, -50%) scale(${scale})`;
            cursorRing.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%) scale(${currentRingScale})`;

            requestAnimationFrame(updatePhysics);
        };

        updatePhysics();
    }
});
