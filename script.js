document.addEventListener('DOMContentLoaded', function() {
    const themeToggle = document.getElementById('theme-toggle');
    const body = document.body;
    const icon = themeToggle.querySelector('i');

    // 检查并应用保存的主题设置
    function applyTheme() {
        const savedTheme = localStorage.getItem('theme');
        if (savedTheme) {
            body.classList.remove('light-theme', 'dark-theme');
            body.classList.add(savedTheme);
            updateIcon(savedTheme === 'dark-theme');
        } else {
            // 如果没有保存的主题，使用系统偏好
            const prefersDarkScheme = window.matchMedia('(prefers-color-scheme: dark)');
            setTheme(prefersDarkScheme.matches);
        }
    }

    // 设置主题
    function setTheme(isDark) {
        body.classList.remove('light-theme', 'dark-theme');
        body.classList.add(isDark ? 'dark-theme' : 'light-theme');
        localStorage.setItem('theme', isDark ? 'dark-theme' : 'light-theme');
        updateIcon(isDark);
    }

    // 更新图标
    function updateIcon(isDark) {
        icon.classList.remove('fa-moon', 'fa-sun');
        icon.classList.add(isDark ? 'fa-sun' : 'fa-moon');
    }

    // 初始应用主题
    applyTheme();

    // 主题切换按钮点击事件
    themeToggle.addEventListener('click', function() {
        const isDark = body.classList.contains('dark-theme');
        setTheme(!isDark);
    });

    // 监听系统主题变化
    const prefersDarkScheme = window.matchMedia('(prefers-color-scheme: dark)');
    prefersDarkScheme.addListener((e) => {
        if (!localStorage.getItem('theme')) {
            setTheme(e.matches);
        }
    });

    // 添加自动加载图片的功能
    const photoGallery = document.getElementById('photo-gallery');
    if (photoGallery) {
        const currentPage = document.body.id; // 假设我们在 body 标签上添加了 id
        loadImages(currentPage);
    }

    function loadImages(page) {
        let baseUrl, imageCount;
        
        if (page === 'artwork1') {
            baseUrl = 'picture/Gallery/'; // 地平线5的图片路径
            imageCount = 50; // 假设地平线5有50张图片，您可以根据实际情况调整
        } else if (page === 'artwork2') {
            baseUrl = 'picture/Gallery1/'; // 极限竞速的图片路径
            imageCount = 50; // 假设极限竞速有50张图片，您可以根据实际情况调整
        } else {
            console.error('Unknown page');
            return;
        }

        const photoGallery = document.getElementById('photo-gallery');
        const initialLoadCount = 10; // 初始加载10张图片
        let loadedCount = 0;

        function loadMoreImages() {
            const remainingCount = imageCount - loadedCount;
            const loadCount = Math.min(10, remainingCount); // 每次加载10张或剩余的所有图片

            for (let i = 1; i <= loadCount; i++) {
                const img = document.createElement('img');
                img.src = `${baseUrl}image${loadedCount + i}.png`;
                img.alt = `${page === 'artwork1' ? '地平线5' : '极限竞速'} 照片 ${loadedCount + i}`;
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

            if (loadedCount >= imageCount) {
                loadMoreButton.style.display = 'none';
            }
        }

        // 初始加载
        loadMoreImages();

        // 创建"加载更多"按钮
        const loadMoreButton = document.createElement('button');
        loadMoreButton.textContent = '加载更多';
        loadMoreButton.className = 'load-more-button';
        loadMoreButton.onclick = loadMoreImages;
        photoGallery.after(loadMoreButton);
    }

    // 添加全屏显示功能
    function showFullscreen(src) {
        const fullscreenContainer = document.createElement('div');
        fullscreenContainer.className = 'fullscreen-container';
        fullscreenContainer.innerHTML = `
            <img src="${src}" alt="全屏图片">
            <button class="close-fullscreen">&times;</button>
        `;
        document.body.appendChild(fullscreenContainer);

        fullscreenContainer.onclick = function(e) {
            if (e.target === this || e.target.className === 'close-fullscreen') {
                document.body.removeChild(this);
            }
        };
    }

    // 移除 loadMoreWorks 函数和相关的事件监听器，因为我们不再需要它们
});