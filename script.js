document.addEventListener('DOMContentLoaded', function() {
    const themeToggle = document.getElementById('theme-toggle');
    const body = document.body;
    const icon = themeToggle ? themeToggle.querySelector('i') : null;

    const galleries = {
        artwork1: {
            baseUrl: 'picture/Gallery/',
            imageCount: 20,
            title: '地平线5'
        },
        artwork2: {
            baseUrl: 'picture/Gallery1/',
            imageCount: 5,
            title: '极限竞速'
        },
        artwork3: {
            baseUrl: 'picture/Gallery2/',
            imageCount: 15,
            title: 'Horizon 6'
        }
    };

    function applyTheme() {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            body.classList.remove('light-theme', 'dark-theme');
            body.classList.add(savedTheme);
            updateIcon(savedTheme === 'dark-theme');
            return;
        }

        const prefersDarkScheme = window.matchMedia('(prefers-color-scheme: dark)');
        setTheme(prefersDarkScheme.matches);
    }

    function setTheme(isDark) {
        body.classList.remove('light-theme', 'dark-theme');
        body.classList.add(isDark ? 'dark-theme' : 'light-theme');
        localStorage.setItem('theme', isDark ? 'dark-theme' : 'light-theme');
        updateIcon(isDark);
    }

    function updateIcon(isDark) {
        if (!icon) {
            return;
        }

        icon.classList.remove('fa-moon', 'fa-sun');
        icon.classList.add(isDark ? 'fa-sun' : 'fa-moon');
    }

    applyTheme();

    if (themeToggle) {
        themeToggle.addEventListener('click', function() {
            const isDark = body.classList.contains('dark-theme');
            setTheme(!isDark);
        });
    }

    const prefersDarkScheme = window.matchMedia('(prefers-color-scheme: dark)');
    if (prefersDarkScheme.addEventListener) {
        prefersDarkScheme.addEventListener('change', function(e) {
            if (!localStorage.getItem('theme')) {
                setTheme(e.matches);
            }
        });
    } else if (prefersDarkScheme.addListener) {
        prefersDarkScheme.addListener(function(e) {
            if (!localStorage.getItem('theme')) {
                setTheme(e.matches);
            }
        });
    }

    const photoGallery = document.getElementById('photo-gallery');
    const currentPage = document.body.id;
    if (photoGallery && galleries[currentPage]) {
        loadImages(photoGallery, galleries[currentPage]);
    }

    function loadImages(photoGallery, gallery) {
        if (gallery.imageCount === 0) {
            const emptyState = document.createElement('p');
            emptyState.className = 'gallery-empty';
            emptyState.textContent = 'Horizon 6 作品正在整理中';
            photoGallery.appendChild(emptyState);
            return;
        }

        const loadMoreButton = document.createElement('button');
        loadMoreButton.textContent = '加载更多';
        loadMoreButton.className = 'load-more-button';
        loadMoreButton.onclick = loadMoreImages;
        photoGallery.after(loadMoreButton);

        let loadedCount = 0;

        function loadMoreImages() {
            const remainingCount = gallery.imageCount - loadedCount;
            const loadCount = Math.min(10, remainingCount);

            for (let i = 1; i <= loadCount; i++) {
                const imageNumber = loadedCount + i;
                const img = document.createElement('img');
                img.src = `${gallery.baseUrl}image${imageNumber}.png`;
                img.alt = `${gallery.title} 照片 ${imageNumber}`;
                img.loading = 'lazy';
                img.onerror = function() {
                    this.remove();
                };
                img.onclick = function() {
                    showFullscreen(this.src);
                };
                photoGallery.appendChild(img);
            }

            loadedCount += loadCount;

            if (loadedCount >= gallery.imageCount) {
                loadMoreButton.style.display = 'none';
            }
        }

        loadMoreImages();
    }

    function showFullscreen(src) {
        const fullscreenContainer = document.createElement('div');
        fullscreenContainer.className = 'fullscreen-container';
        fullscreenContainer.innerHTML = `
            <img src="${src}" alt="全屏图片">
            <button class="close-fullscreen">&times;</button>
        `;
        document.body.appendChild(fullscreenContainer);

        const fullscreenImage = fullscreenContainer.querySelector('img');
        let scale = 1;
        let translateX = 0;
        let translateY = 0;
        let isDragging = false;
        let dragStartX = 0;
        let dragStartY = 0;
        let startTranslateX = 0;
        let startTranslateY = 0;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        fullscreenImage.draggable = false;

        function updateImageTransform() {
            fullscreenImage.style.transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
            fullscreenImage.style.cursor = isDragging ? 'grabbing' : (scale > 1 ? 'grab' : 'zoom-in');
        }

        fullscreenContainer.addEventListener('wheel', function(e) {
            e.preventDefault();
            e.stopPropagation();
            const nextScale = scale + (e.deltaY < 0 ? 0.15 : -0.15);
            scale = Math.min(Math.max(nextScale, 0.5), 4);
            if (scale <= 1) {
                translateX = 0;
                translateY = 0;
            }
            updateImageTransform();
        }, { passive: false });

        fullscreenImage.addEventListener('pointerdown', function(e) {
            e.preventDefault();
            isDragging = true;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
            startTranslateX = translateX;
            startTranslateY = translateY;
            fullscreenImage.setPointerCapture(e.pointerId);
            updateImageTransform();
        });

        fullscreenImage.addEventListener('pointermove', function(e) {
            if (!isDragging) {
                return;
            }

            e.preventDefault();
            translateX = startTranslateX + e.clientX - dragStartX;
            translateY = startTranslateY + e.clientY - dragStartY;
            updateImageTransform();
        });

        function stopDragging(e) {
            if (!isDragging) {
                return;
            }

            isDragging = false;
            if (e && fullscreenImage.hasPointerCapture(e.pointerId)) {
                fullscreenImage.releasePointerCapture(e.pointerId);
            }
            updateImageTransform();
        }

        fullscreenImage.addEventListener('pointerup', stopDragging);
        fullscreenImage.addEventListener('pointercancel', stopDragging);

        function closeFullscreen() {
            document.body.style.overflow = previousOverflow;
            document.body.removeChild(fullscreenContainer);
        }

        fullscreenContainer.onclick = function(e) {
            if (e.target === this || e.target.className === 'close-fullscreen') {
                closeFullscreen();
            }
        };
    }
});

