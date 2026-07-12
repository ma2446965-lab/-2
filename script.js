// Saydaleytak - Online Pharmacy Web App
// Vanilla JS with full bilingual (EN/AR), Dark/Light, Admin, Cart, WhatsApp integration

// Global State
let currentLang = localStorage.getItem('lang') || 'en';
let currentTheme = localStorage.getItem('theme') || 'light';
let currentView = 'home';
let currentProductModal = null;
let currentModalQuantity = 1;
let filteredProducts = [];

// Default Data
const DEFAULT_CATEGORIES = [
    { id: 'cat1', nameEn: 'Medicines', nameAr: 'أدوية', icon: 'fa-pills' },
    { id: 'cat2', nameEn: 'Supplements', nameAr: 'مكملات غذائية', icon: 'fa-capsules' },
    { id: 'cat3', nameEn: 'Skincare', nameAr: 'عناية بالبشرة', icon: 'fa-spa' },
    { id: 'cat4', nameEn: 'Baby Care', nameAr: 'عناية بالأطفال', icon: 'fa-baby' },
    { id: 'cat5', nameEn: 'Vitamins', nameAr: 'فيتامينات', icon: 'fa-apple-alt' },
    { id: 'cat6', nameEn: 'Personal Care', nameAr: 'عناية شخصية', icon: 'fa-heart' }
];

const DEFAULT_PRODUCTS = [
    {
        id: 'p1',
        nameEn: 'Paracetamol 500mg',
        nameAr: 'باراسيتامول 500 مجم',
        descEn: 'Fast relief from fever, headaches and mild to moderate pain. Safe for adults and children over 12.',
        descAr: 'تخفيف سريع من الحمى والصداع والألم الخفيف إلى المتوسط. آمن للبالغين والأطفال فوق 12 عامًا.',
        price: 45,
        stock: 120,
        category: 'cat1',
        image: 'https://picsum.photos/id/1005/300/300',
        usageEn: 'Take 1-2 tablets every 4-6 hours as needed. Do not exceed 8 tablets in 24 hours.',
        usageAr: 'تناول 1-2 أقراص كل 4-6 ساعات حسب الحاجة. لا تتجاوز 8 أقراص في 24 ساعة.',
        dosageEn: 'Adults: 500-1000mg every 4-6 hrs. Max 4g/day.',
        dosageAr: 'البالغين: 500-1000 مجم كل 4-6 ساعات. الحد الأقصى 4 جم يوميًا.',
        warningsEn: 'Do not take if you have liver disease. Consult doctor if pregnant.',
        warningsAr: 'لا تتناول إذا كنت تعاني من مرض كبدي. استشر الطبيب إذا كنت حاملاً.'
    },
    {
        id: 'p2',
        nameEn: 'Vitamin D3 10,000 IU',
        nameAr: 'فيتامين د3 10000 وحدة',
        descEn: 'High potency vitamin D supplement to support bone health and immune function.',
        descAr: 'مكمل فيتامين د عالي الفعالية لدعم صحة العظام ووظيفة المناعة.',
        price: 125,
        stock: 85,
        category: 'cat2',
        image: 'https://picsum.photos/id/201/300/300',
        usageEn: 'Take 1 capsule daily with a meal. Best taken in the morning.',
        usageAr: 'تناول كبسولة واحدة يوميًا مع الوجبة. يفضل تناولها صباحًا.',
        dosageEn: '1 capsule daily. Do not exceed recommended dose.',
        dosageAr: 'كبسولة واحدة يوميًا. لا تتجاوز الجرعة الموصى بها.',
        warningsEn: 'Keep out of reach of children. Store in a cool, dry place.',
        warningsAr: 'احفظ بعيدًا عن متناول الأطفال. يُخزن في مكان بارد وجاف.'
    },
    {
        id: 'p3',
        nameEn: 'Nivea Men Sensitive Shaving Gel',
        nameAr: 'جل حلاقة نيفيا مين الحساس',
        descEn: 'Moisturizing shaving gel for sensitive skin. Protects against irritation.',
        descAr: 'جل حلاقة مرطب للبشرة الحساسة. يحمي من التهيج.',
        price: 95,
        stock: 65,
        category: 'cat3',
        image: 'https://picsum.photos/id/106/300/300',
        usageEn: 'Apply a small amount to wet skin before shaving. Rinse thoroughly.',
        usageAr: 'ضع كمية صغيرة على البشرة الرطبة قبل الحلاقة. اشطف جيدًا.',
        dosageEn: 'Use as needed for shaving.',
        dosageAr: 'استخدم حسب الحاجة للحلاقة.',
        warningsEn: 'For external use only. Avoid contact with eyes.',
        warningsAr: 'للاستخدام الخارجي فقط. تجنب ملامسة العينين.'
    },
    {
        id: 'p4',
        nameEn: 'Johnson\'s Baby Powder',
        nameAr: 'بودرة جونسون للأطفال',
        descEn: 'Classic baby powder to keep skin dry and comfortable. Hypoallergenic.',
        descAr: 'بودرة أطفال كلاسيكية للحفاظ على جفاف البشرة وراحتها. مضادة للحساسية.',
        price: 55,
        stock: 210,
        category: 'cat4',
        image: 'https://picsum.photos/id/1009/300/300',
        usageEn: 'Sprinkle lightly on skin after bathing. Avoid inhalation.',
        usageAr: 'رش برفق على البشرة بعد الاستحمام. تجنب الاستنشاق.',
        dosageEn: 'Use as needed.',
        dosageAr: 'استخدم حسب الحاجة.',
        warningsEn: 'Keep away from face. Discontinue use if irritation occurs.',
        warningsAr: 'ابتعد عن الوجه. توقف عن الاستخدام إذا حدث تهيج.'
    },
    {
        id: 'p5',
        nameEn: 'Omega-3 Fish Oil 1000mg',
        nameAr: 'زيت السمك أوميجا 3 1000 مجم',
        descEn: 'Premium omega-3 supplement for heart, brain and joint health.',
        descAr: 'مكمل أوميجا 3 فاخر لصحة القلب والدماغ والمفاصل.',
        price: 190,
        stock: 45,
        category: 'cat5',
        image: 'https://picsum.photos/id/312/300/300',
        usageEn: 'Take 1 softgel twice daily with meals.',
        usageAr: 'تناول كبسولة واحدة مرتين يوميًا مع الوجبات.',
        dosageEn: '2 softgels daily.',
        dosageAr: 'كبسولتان يوميًا.',
        warningsEn: 'Consult a doctor before use if you have bleeding disorders.',
        warningsAr: 'استشر طبيبًا قبل الاستخدام إذا كان لديك اضطرابات نزيف.'
    },
    {
        id: 'p6',
        nameEn: 'Cetaphil Gentle Skin Cleanser',
        nameAr: 'غسول سيتافيل الرقيق للبشرة',
        descEn: 'Gentle daily facial cleanser for all skin types. Non-drying formula.',
        descAr: 'غسول وجه يومي لطيف لجميع أنواع البشرة. تركيبة غير مجففة.',
        price: 135,
        stock: 92,
        category: 'cat3',
        image: 'https://picsum.photos/id/160/300/300',
        usageEn: 'Apply to wet face, gently massage, rinse with water. Use twice daily.',
        usageAr: 'ضع على الوجه الرطب، دلك بلطف، اشطف بالماء. استخدم مرتين يوميًا.',
        dosageEn: 'Twice daily.',
        dosageAr: 'مرتين يوميًا.',
        warningsEn: 'For external use only. Avoid eyes.',
        warningsAr: 'للاستخدام الخارجي فقط. تجنب العينين.'
    },
    {
        id: 'p7',
        nameEn: 'Panadol Extra',
        nameAr: 'بانادول إكسترا',
        descEn: 'Fast acting pain relief with added caffeine for stronger effect.',
        descAr: 'تخفيف سريع للألم مع إضافة الكافيين لتأثير أقوى.',
        price: 68,
        stock: 140,
        category: 'cat1',
        image: 'https://picsum.photos/id/292/300/300',
        usageEn: '1-2 tablets every 4 hours. Max 8 tablets in 24 hrs.',
        usageAr: '1-2 أقراص كل 4 ساعات. الحد الأقصى 8 أقراص في 24 ساعة.',
        dosageEn: 'Adults only. Max 4g paracetamol/day.',
        dosageAr: 'للبالغين فقط. الحد الأقصى 4 جم باراسيتامول يوميًا.',
        warningsEn: 'Do not exceed recommended dose. Contains paracetamol.',
        warningsAr: 'لا تتجاوز الجرعة الموصى بها. يحتوي على الباراسيتامول.'
    },
    {
        id: 'p8',
        nameEn: 'Pampers Baby Diapers Size 4',
        nameAr: 'حفاضات بامبرز حجم 4',
        descEn: 'Ultra soft diapers with up to 12 hours of leak protection.',
        descAr: 'حفاضات فائقة النعومة مع حماية من التسرب تصل إلى 12 ساعة.',
        price: 245,
        stock: 55,
        category: 'cat4',
        image: 'https://picsum.photos/id/180/300/300',
        usageEn: 'Change every 3-4 hours or as needed.',
        usageAr: 'غير كل 3-4 ساعات أو حسب الحاجة.',
        dosageEn: 'Use as needed.',
        dosageAr: 'استخدم حسب الحاجة.',
        warningsEn: 'Keep away from fire.',
        warningsAr: 'احفظ بعيدًا عن النار.'
    }
];

const DEFAULT_BANNERS = [
    { id: 'b1', textEn: 'Free delivery on orders over 300 EGP', textAr: 'توصيل مجاني للطلبات أكثر من 300 جنيه' },
    { id: 'b2', textEn: '20% off all Vitamins this month', textAr: 'خصم 20% على جميع الفيتامينات هذا الشهر' }
];

// Data Storage Functions (localStorage)
function getProducts() {
    const stored = localStorage.getItem('saydaleytak_products');
    return stored ? JSON.parse(stored) : [...DEFAULT_PRODUCTS];
}

function saveProducts(products) {
    localStorage.setItem('saydaleytak_products', JSON.stringify(products));
}

function getCategories() {
    const stored = localStorage.getItem('saydaleytak_categories');
    return stored ? JSON.parse(stored) : [...DEFAULT_CATEGORIES];
}

function saveCategories(categories) {
    localStorage.setItem('saydaleytak_categories', JSON.stringify(categories));
}

function getBanners() {
    const stored = localStorage.getItem('saydaleytak_banners');
    return stored ? JSON.parse(stored) : [...DEFAULT_BANNERS];
}

function saveBanners(banners) {
    localStorage.setItem('saydaleytak_banners', JSON.stringify(banners));
}

function getCart() {
    const stored = localStorage.getItem('saydaleytak_cart');
    return stored ? JSON.parse(stored) : [];
}

function saveCart(cart) {
    localStorage.setItem('saydaleytak_cart', JSON.stringify(cart));
    updateCartCount();
}

// Utility: Show Toast
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    
    const toast = document.createElement('div');
    toast.className = `toast flex items-center gap-x-3 px-5 py-[13px] shadow-xl text-sm rounded-3xl max-w-[300px] ${type === 'success' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'}`;
    
    toast.innerHTML = `
        <div class="flex-1">${message}</div>
        <button class="text-lg font-light opacity-75 hover:opacity-100">&times;</button>
    `;
    
    container.appendChild(toast);
    
    // Auto remove
    setTimeout(() => {
        if (toast && toast.parentNode) toast.parentNode.removeChild(toast);
    }, 3800);
    
    // Manual close
    toast.querySelector('button').onclick = () => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    };
}

// Language & Theme Initialization
function initializeLanguageAndTheme() {
    // Apply language
    applyLanguage(currentLang);
    
    // Apply theme
    if (currentTheme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
    
    // Update theme icon
    updateThemeIcon();
    
    // Set initial lang buttons
    updateLangButtons();
}

function updateLangButtons() {
    const btnEn = document.getElementById('lang-en');
    const btnAr = document.getElementById('lang-ar');
    
    if (!btnEn || !btnAr) return;
    
    if (currentLang === 'en') {
        btnEn.classList.add('active');
        btnAr.classList.remove('active');
    } else {
        btnEn.classList.remove('active');
        btnAr.classList.add('active');
    }
}

function toggleLanguage(lang) {
    currentLang = lang;
    localStorage.setItem('lang', currentLang);
    
    applyLanguage(currentLang);
    updateLangButtons();
    
    // Refresh current view with new translations
    refreshCurrentView();
    
    // Re-populate filters that depend on language
    if (currentView === 'shop') {
        setTimeout(() => {
            const catFilter = document.getElementById('category-filter');
            if (catFilter) {
                const currentValue = catFilter.value;
                catFilter.innerHTML = '<option value="">All Categories</option>';
                const categories = getCategories();
                categories.forEach(cat => {
                    const opt = document.createElement('option');
                    opt.value = cat.id;
                    opt.textContent = currentLang === 'en' ? cat.nameEn : cat.nameAr;
                    catFilter.appendChild(opt);
                });
                catFilter.value = currentValue;
            }
        }, 50);
    }
}

function applyLanguage(lang) {
    const isRTL = lang === 'ar';
    document.documentElement.dir = isRTL ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
    
    // Toggle visibility of language-specific elements
    const enEls = document.querySelectorAll('[id$="-en"]');
    const arEls = document.querySelectorAll('[id$="-ar"]');
    
    enEls.forEach(el => {
        if (lang === 'en') el.classList.remove('hidden');
        else el.classList.add('hidden');
    });
    
    arEls.forEach(el => {
        if (lang === 'ar') el.classList.remove('hidden');
        else el.classList.add('hidden');
    });
    
    // Update all dynamic text elements that have lang attributes
    updateDynamicTranslations();
    
    // Update category filter labels if shop is open
    if (currentView === 'shop') {
        const catFilter = document.getElementById('category-filter');
        if (catFilter) {
            const currentVal = catFilter.value;
            catFilter.innerHTML = `<option value="">${lang === 'en' ? 'All Categories' : 'كل الفئات'}</option>`;
            
            const categories = getCategories();
            categories.forEach(cat => {
                const opt = document.createElement('option');
                opt.value = cat.id;
                opt.textContent = lang === 'en' ? cat.nameEn : cat.nameAr;
                catFilter.appendChild(opt);
            });
            
            if (currentVal) catFilter.value = currentVal;
        }
    }
}

function updateDynamicTranslations() {
    // Update nav links
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
        const nav = link.dataset.nav;
        if (nav === 'home') link.innerHTML = currentLang === 'en' ? 'Home' : 'الرئيسية';
        if (nav === 'shop') link.innerHTML = currentLang === 'en' ? 'Shop' : 'المتجر';
    });
    
    // Update footer texts if needed (static)
    // Dynamic updates handled in respective functions
}

function refreshCurrentView() {
    if (currentView === 'home') {
        renderHome();
    } else if (currentView === 'shop') {
        renderShop();
    } else if (currentView === 'cart') {
        renderCart();
    }
}

function toggleTheme() {
    currentTheme = currentTheme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', currentTheme);
    
    if (currentTheme === 'dark') {
        document.documentElement.classList.add('dark');
    } else {
        document.documentElement.classList.remove('dark');
    }
    
    updateThemeIcon();
    
    // Refresh current view so any dynamic elements look correct
    setTimeout(() => {
        if (currentView === 'shop') {
            const container = document.getElementById('products-grid');
            if (container && filteredProducts.length > 0) {
                renderProductsGrid(container, filteredProducts);
            }
        }
    }, 100);
}

function updateThemeIcon() {
    const icon = document.getElementById('theme-icon');
    if (!icon) return;
    
    if (currentTheme === 'dark') {
        icon.classList.remove('fa-moon');
        icon.classList.add('fa-sun');
    } else {
        icon.classList.remove('fa-sun');
        icon.classList.add('fa-moon');
    }
}

// Navigation & Views
function showView(view) {
    // Hide all views
    document.getElementById('home-view').classList.add('hidden');
    document.getElementById('shop-view').classList.add('hidden');
    document.getElementById('cart-view').classList.add('hidden');
    
    // Show requested view
    if (view === 'home') {
        document.getElementById('home-view').classList.remove('hidden');
        currentView = 'home';
        renderHome();
    } else if (view === 'shop') {
        document.getElementById('shop-view').classList.remove('hidden');
        currentView = 'shop';
        renderShop();
    } else if (view === 'cart') {
        document.getElementById('cart-view').classList.remove('hidden');
        currentView = 'cart';
        renderCart();
    }
    
    // Close mobile nav if open
    const mobileNav = document.getElementById('mobile-nav');
    if (mobileNav) mobileNav.classList.add('hidden');
    
    // Update active nav styling
    updateActiveNav(view);
}

function updateActiveNav(view) {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
        if (link.dataset.nav === view || (view === 'shop' && link.dataset.nav === 'shop')) {
            link.classList.add('active');
        }
    });
}

function toggleMobileNav() {
    const mobileNav = document.getElementById('mobile-nav');
    mobileNav.classList.toggle('hidden');
}

// Home Page Rendering
function renderHome() {
    renderCategories();
    renderFeaturedProducts();
    renderBanners();
    
    // Update hero translations
    const heroTitleEn = document.getElementById('hero-title-en');
    const heroTitleAr = document.getElementById('hero-title-ar');
    const heroSubEn = document.getElementById('hero-subtitle-en');
    const heroSubAr = document.getElementById('hero-subtitle-ar');
    
    if (heroTitleEn) heroTitleEn.style.display = currentLang === 'en' ? 'block' : 'none';
    if (heroTitleAr) heroTitleAr.style.display = currentLang === 'ar' ? 'block' : 'none';
    if (heroSubEn) heroSubEn.style.display = currentLang === 'en' ? 'block' : 'none';
    if (heroSubAr) heroSubAr.style.display = currentLang === 'ar' ? 'block' : 'none';
    
    // Update button texts
    const shopNowBtn = document.getElementById('shop-now-btn');
    const exploreBtn = document.getElementById('explore-btn');
    
    if (shopNowBtn) shopNowBtn.innerHTML = currentLang === 'en' ? 'Shop Now' : 'تسوق الآن';
    if (exploreBtn) exploreBtn.innerHTML = currentLang === 'en' ? 'Explore Categories' : 'استكشف الفئات';
    
    // Trust bar texts
    updateTrustBarTexts();
}

function updateTrustBarTexts() {
    const secure = document.getElementById('trust-secure');
    const delivery = document.getElementById('trust-delivery');
    const support = document.getElementById('trust-support');
    
    if (secure) secure.innerHTML = currentLang === 'en' ? 'Secure Payments' : 'دفع آمن';
    if (delivery) delivery.innerHTML = currentLang === 'en' ? 'Same-day Delivery in Cairo' : 'التوصيل في نفس اليوم بالقاهرة';
    if (support) support.innerHTML = currentLang === 'en' ? '24/7 Support' : 'دعم على مدار الساعة';
}

function renderCategories() {
    const container = document.getElementById('categories-grid');
    if (!container) return;
    
    const categories = getCategories();
    container.innerHTML = '';
    
    categories.forEach(cat => {
        const name = currentLang === 'en' ? cat.nameEn : cat.nameAr;
        
        const div = document.createElement('div');
        div.className = `category-card cursor-pointer bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 p-4 rounded-3xl flex flex-col items-center justify-center text-center hover:border-emerald-300 transition-all`;
        
        div.innerHTML = `
            <div class="w-12 h-12 flex items-center justify-center bg-emerald-100 dark:bg-emerald-900 text-emerald-700 dark:text-emerald-300 rounded-2xl mb-3">
                <i class="fa-solid ${cat.icon} text-3xl"></i>
            </div>
            <div class="font-extrabold text-sm tracking-tight">${name}</div>
            <div class="text-[10px] text-emerald-600 mt-px">${currentLang === 'en' ? 'Shop now' : 'تسوق الآن'}</div>
        `;
        
        div.onclick = () => {
            showView('shop');
            // Filter by category automatically
            setTimeout(() => {
                const filterSelect = document.getElementById('category-filter');
                if (filterSelect) {
                    filterSelect.value = cat.id;
                    filterProducts();
                }
            }, 300);
        };
        
        container.appendChild(div);
    });
}

function renderFeaturedProducts() {
    const container = document.getElementById('featured-products');
    if (!container) return;
    
    const products = getProducts();
    container.innerHTML = '';
    
    // Take first 6 products as "best sellers"
    const featured = products.slice(0, 6);
    
    featured.forEach(product => {
        const card = createProductCard(product, true);
        container.appendChild(card);
    });
}

function renderBanners() {
    const bannerText = document.getElementById('banner-offer-text');
    if (!bannerText) return;
    
    const banners = getBanners();
    if (banners.length > 0) {
        const banner = banners[0];
        bannerText.innerHTML = currentLang === 'en' ? banner.textEn : banner.textAr;
    }
}

// Shop Page
function renderShop() {
    const container = document.getElementById('products-grid');
    if (!container) return;
    
    const products = getProducts();
    const categories = getCategories();
    
    // Populate category filter if empty
    populateCategoryFilter(categories);
    
    // Show all products initially
    filteredProducts = [...products];
    renderProductsGrid(container, filteredProducts);
    
    // Update count
    updateProductsCount(filteredProducts.length);
    
    // Attach search listeners (if not already)
    const searchInput = document.getElementById('shop-search');
    if (searchInput && !searchInput.dataset.bound) {
        searchInput.dataset.bound = 'true';
        searchInput.onkeyup = filterProducts;
    }
}

function populateCategoryFilter(categories) {
    const select = document.getElementById('category-filter');
    if (!select || select.options.length > 1) return; // Already populated
    
    categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = currentLang === 'en' ? cat.nameEn : cat.nameAr;
        select.appendChild(opt);
    });
}

function updateProductsCount(count) {
    const el = document.getElementById('product-count');
    if (el) el.textContent = count;
}

function filterProducts() {
    const searchVal = document.getElementById('shop-search').value.toLowerCase().trim();
    const catFilter = document.getElementById('category-filter').value;
    const stockOnly = document.getElementById('in-stock-filter').checked;
    const priceFilter = document.getElementById('price-filter').value;
    
    const allProducts = getProducts();
    
    filteredProducts = allProducts.filter(product => {
        const nameMatch = (currentLang === 'en' ? product.nameEn : product.nameAr).toLowerCase().includes(searchVal);
        const catMatch = !catFilter || product.category === catFilter;
        const stockMatch = !stockOnly || product.stock > 0;
        
        let priceMatch = true;
        if (priceFilter) {
            const price = product.price;
            if (priceFilter === '0-100') priceMatch = price <= 100;
            else if (priceFilter === '100-300') priceMatch = price > 100 && price <= 300;
            else if (priceFilter === '300-500') priceMatch = price > 300 && price <= 500;
            else if (priceFilter === '500+') priceMatch = price > 500;
        }
        
        return nameMatch && catMatch && stockMatch && priceMatch;
    });
    
    const container = document.getElementById('products-grid');
    renderProductsGrid(container, filteredProducts);
    updateProductsCount(filteredProducts.length);
}

function renderProductsGrid(container, products) {
    container.innerHTML = '';
    
    if (products.length === 0) {
        const empty = document.createElement('div');
        empty.className = `col-span-full text-center py-10`;
        empty.innerHTML = `
            <div class="flex flex-col items-center justify-center text-center">
                <i class="fa-solid fa-search text-4xl text-gray-300 dark:text-gray-700 mb-3"></i>
                <div class="font-extrabold text-xl">No products found</div>
                <div class="text-sm text-gray-400 mt-1">Try adjusting your filters</div>
                <button onclick="resetFilters()" class="mt-4 text-xs px-5 py-2 bg-emerald-100 text-emerald-700 font-medium rounded-2xl">Reset Filters</button>
            </div>
        `;
        container.appendChild(empty);
        return;
    }
    
    products.forEach(product => {
        const card = createProductCard(product);
        container.appendChild(card);
    });
}

function resetFilters() {
    document.getElementById('shop-search').value = '';
    document.getElementById('category-filter').value = '';
    document.getElementById('in-stock-filter').checked = false;
    document.getElementById('price-filter').value = '';
    
    const container = document.getElementById('products-grid');
    const allProducts = getProducts();
    filteredProducts = [...allProducts];
    renderProductsGrid(container, filteredProducts);
    updateProductsCount(filteredProducts.length);
}

function createProductCard(product, isFeatured = false) {
    const card = document.createElement('div');
    card.className = `product-card bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-3xl overflow-hidden shadow-sm flex flex-col group`;
    
    const productName = currentLang === 'en' ? product.nameEn : product.nameAr;
    const inStock = product.stock > 0;
    
    card.innerHTML = `
        <div class="relative">
            <img src="${product.image}" class="w-full aspect-square object-cover transition-all group-hover:scale-[1.03]" alt="${productName}">
            
            ${!inStock ? `<div class="absolute top-3 right-3 px-3 py-px bg-red-600 text-white text-xs font-extrabold rounded-3xl flex items-center justify-center" style="height:22px"><span class="px-1">Out of stock</span></div>` : ''}
            
            <div class="absolute top-3 left-3">
                <div class="px-3 py-[1px] text-xs bg-white dark:bg-gray-800 font-bold shadow-sm rounded-3xl flex items-center justify-center text-emerald-700" style="height: 22px">
                    <span>${getCategoryName(product.category)}</span>
                </div>
            </div>
        </div>
        
        <div class="p-4 flex flex-col flex-1">
            <div class="font-extrabold text-[15.5px] tracking-tight line-clamp-2">${productName}</div>
            
            <div class="flex items-baseline mt-auto pt-3">
                <div class="font-extrabold text-2xl text-emerald-700">${product.price} <span class="text-xs font-medium">EGP</span></div>
            </div>
            
            <div class="flex items-center gap-x-2 mt-4">
                <button onclick="event.stopImmediatePropagation(); addToCart('${product.id}');" 
                        class="add-btn flex-1 flex items-center justify-center transition-colors gap-x-2 py-[9px] text-xs font-extrabold bg-emerald-100 hover:bg-emerald-700 text-emerald-700 hover:text-white rounded-3xl">
                    <i class="fa-solid fa-cart-plus"></i>
                    <span class="font-extrabold">${currentLang === 'en' ? 'Add' : 'أضف'}</span>
                </button>
                
                <button onclick="event.stopImmediatePropagation(); showProductModal('${product.id}');" 
                        class="flex-1 flex items-center justify-center py-[9px] px-2 transition-colors gap-x-1 text-xs font-extrabold border border-emerald-300 text-emerald-700 rounded-3xl hover:bg-emerald-50 dark:hover:bg-gray-700">
                    <span>${currentLang === 'en' ? 'Details' : 'التفاصيل'}</span>
                </button>
            </div>
        </div>
    `;
    
    // Click card to show details
    card.onclick = (e) => {
        if (!e.target.closest('button')) {
            showProductModal(product.id);
        }
    };
    
    return card;
}

function getCategoryName(catId) {
    const categories = getCategories();
    const cat = categories.find(c => c.id === catId);
    if (!cat) return currentLang === 'en' ? 'General' : 'عام';
    return currentLang === 'en' ? cat.nameEn : cat.nameAr;
}

// Product Modal
function showProductModal(productId) {
    const modal = document.getElementById('product-modal');
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    
    if (!product) return;
    
    currentProductModal = product;
    currentModalQuantity = 1;
    
    // Populate modal
    document.getElementById('modal-product-image').src = product.image;
    document.getElementById('modal-product-name').innerHTML = currentLang === 'en' ? product.nameEn : product.nameAr;
    document.getElementById('modal-description').innerHTML = currentLang === 'en' ? product.descEn : product.descAr;
    document.getElementById('modal-price').innerHTML = `${product.price} <span class="text-sm font-medium">EGP</span>`;
    
    // Original price placeholder
    const origPrice = document.getElementById('modal-original-price');
    if (product.originalPrice) {
        origPrice.innerHTML = `${product.originalPrice} EGP`;
        origPrice.style.display = 'block';
    } else {
        origPrice.style.display = 'none';
    }
    
    // Stock
    const stockEl = document.getElementById('modal-stock');
    if (product.stock > 0) {
        stockEl.innerHTML = `<span class="px-3 py-px text-xs font-extrabold text-emerald-700 bg-emerald-100 dark:bg-emerald-900 rounded-3xl">In stock (${product.stock})</span>`;
    } else {
        stockEl.innerHTML = `<span class="px-3 py-px text-xs font-extrabold bg-red-100 text-red-600 rounded-3xl">Out of stock</span>`;
    }
    
    // Category badge
    document.getElementById('modal-category-badge').innerHTML = getCategoryName(product.category);
    
    // Extra details
    document.getElementById('modal-usage').innerHTML = currentLang === 'en' ? product.usageEn : product.usageAr;
    document.getElementById('modal-dosage').innerHTML = currentLang === 'en' ? product.dosageEn : product.dosageAr;
    document.getElementById('modal-warnings').innerHTML = currentLang === 'en' ? product.warningsEn : product.warningsAr;
    
    // Quantity
    document.getElementById('modal-quantity').innerHTML = currentModalQuantity;
    
    // Button text
    const btnText = document.getElementById('add-to-cart-btn');
    if (btnText) btnText.innerHTML = currentLang === 'en' ? 'Add to Cart' : 'أضف للسلة';
    
    // Render related products
    renderRelatedProducts(product);
    
    // Show modal
    modal.style.display = 'flex';
    modal.classList.remove('hidden');
}

function hideProductModal() {
    const modal = document.getElementById('product-modal');
    modal.style.display = 'none';
    modal.classList.add('hidden');
    currentProductModal = null;
}

function changeModalQuantity(delta) {
    if (!currentProductModal) return;
    
    currentModalQuantity = Math.max(1, Math.min(currentModalQuantity + delta, currentProductModal.stock));
    document.getElementById('modal-quantity').innerHTML = currentModalQuantity;
}

function addCurrentProductToCart() {
    if (!currentProductModal) return;
    
    addToCart(currentProductModal.id, currentModalQuantity);
    hideProductModal();
}

function renderRelatedProducts(product) {
    const container = document.getElementById('related-products');
    container.innerHTML = '';
    
    const allProducts = getProducts();
    const related = allProducts.filter(p => p.id !== product.id && p.category === product.category).slice(0, 5);
    
    if (related.length === 0) {
        // If no same-category, show random 4
        const randomRelated = allProducts.filter(p => p.id !== product.id).sort(() => 0.5 - Math.random()).slice(0, 4);
        randomRelated.forEach(p => {
            const miniCard = createMiniProductCard(p);
            container.appendChild(miniCard);
        });
    } else {
        related.forEach(p => {
            const miniCard = createMiniProductCard(p);
            container.appendChild(miniCard);
        });
    }
}

function createMiniProductCard(product) {
    const card = document.createElement('div');
    card.className = `cursor-pointer bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 p-2 rounded-2xl hover:shadow-sm transition-all`;
    
    const name = currentLang === 'en' ? product.nameEn : product.nameAr;
    
    card.innerHTML = `
        <div class="flex gap-3 items-center">
            <img src="${product.image}" class="w-12 h-12 rounded-2xl object-cover flex-shrink-0 border border-gray-200" alt="${name}">
            <div class="flex-1 min-w-0">
                <div class="font-extrabold text-sm line-clamp-2">${name}</div>
                <div class="font-extrabold text-emerald-700 text-xs mt-px">${product.price} EGP</div>
            </div>
        </div>
    `;
    
    card.onclick = () => {
        hideProductModal();
        setTimeout(() => {
            showProductModal(product.id);
        }, 250);
    };
    
    return card;
}

// Cart Functions
function addToCart(productId, quantity = 1) {
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    
    if (!product || product.stock < 1) {
        showToast('Product is out of stock!', 'error');
        return;
    }
    
    let cart = getCart();
    const existing = cart.findIndex(item => item.id === productId);
    
    if (existing !== -1) {
        // Increase quantity
        if (cart[existing].quantity + quantity > product.stock) {
            showToast('Cannot add more than available stock!', 'error');
            return;
        }
        cart[existing].quantity += quantity;
    } else {
        cart.push({
            id: productId,
            quantity: quantity,
            price: product.price,
            nameEn: product.nameEn,
            nameAr: product.nameAr,
            image: product.image
        });
    }
    
    saveCart(cart);
    showToast(`${quantity} × ${currentLang === 'en' ? product.nameEn : product.nameAr} added to cart!`);
    
    // Update cart count immediately
    updateCartCount();
}

function updateCartCount() {
    const cart = getCart();
    const countEl = document.getElementById('cart-count');
    
    if (!countEl) return;
    
    let totalItems = 0;
    cart.forEach(item => totalItems += item.quantity);
    
    countEl.textContent = totalItems;
    countEl.style.display = totalItems > 0 ? 'flex' : 'none';
}

function renderCart() {
    const container = document.getElementById('cart-items-container');
    const cart = getCart();
    
    container.innerHTML = '';
    
    if (cart.length === 0) {
        container.innerHTML = `
            <div class="flex flex-col items-center justify-center py-16 text-center border border-dashed border-gray-200 dark:border-gray-700 rounded-3xl">
                <i class="fa-solid fa-shopping-cart text-4xl text-gray-300 mb-4"></i>
                <div class="font-extrabold">Your cart is empty</div>
                <div class="text-xs text-gray-400 mt-1">Add some products to get started!</div>
                <button onclick="showView('shop')" class="mt-6 px-7 text-xs py-3 bg-emerald-600 text-white rounded-3xl text-sm font-bold">Browse Products</button>
            </div>
        `;
        
        // Hide summary
        document.getElementById('cart-items-count').innerHTML = '';
        document.getElementById('cart-subtotal').innerHTML = '0 EGP';
        document.getElementById('cart-delivery').innerHTML = '35 EGP';
        document.getElementById('cart-total').innerHTML = '35 EGP';
        return;
    }
    
    document.getElementById('cart-items-count').innerHTML = `${cart.length} items`;
    
    let subtotal = 0;
    
    cart.forEach((item, index) => {
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;
        
        const itemName = currentLang === 'en' ? item.nameEn : item.nameAr;
        
        const itemDiv = document.createElement('div');
        itemDiv.className = `cart-item flex items-center gap-x-4 border border-gray-200 dark:border-gray-700 p-4 rounded-3xl bg-white dark:bg-gray-800`;
        
        itemDiv.innerHTML = `
            <div class="flex-shrink-0">
                <img src="${item.image}" class="w-16 h-16 object-cover rounded-2xl border border-gray-100 dark:border-gray-700" alt="${itemName}">
            </div>
            
            <div class="flex-1 min-w-0">
                <div class="font-extrabold tracking-tight">${itemName}</div>
                <div class="flex items-center gap-2 mt-px">
                    <div class="font-extrabold text-emerald-600">${item.price} EGP</div>
                    <div class="text-xs text-gray-400">× ${item.quantity}</div>
                </div>
            </div>
            
            <div class="flex flex-col items-end justify-between h-full">
                <div class="font-extrabold text-lg">${itemTotal} <span class="text-xs">EGP</span></div>
                
                <div class="flex items-center gap-x-px mt-3">
                    <button onclick="changeCartItemQuantity(${index}, -1)" class="w-7 h-7 flex items-center justify-center border border-gray-300 dark:border-gray-700 text-xl leading-none rounded-l-2xl hover:bg-emerald-50 dark:hover:bg-gray-700">-</button>
                    <div class="w-9 text-center text-sm font-extrabold border-t border-b border-gray-300 dark:border-gray-700 py-[1px]">${item.quantity}</div>
                    <button onclick="changeCartItemQuantity(${index}, 1)" class="w-7 h-7 flex items-center justify-center border border-gray-300 dark:border-gray-700 text-xl leading-none rounded-r-2xl hover:bg-emerald-50 dark:hover:bg-gray-700">+</button>
                    
                    <button onclick="removeFromCart(${index})" class="ml-2 w-7 h-7 flex items-center justify-center text-red-400 hover:text-red-600">
                        <i class="fa-solid fa-trash text-xs"></i>
                    </button>
                </div>
            </div>
        `;
        
        container.appendChild(itemDiv);
    });
    
    // Summary calculations
    const deliveryFee = 35;
    const total = subtotal + deliveryFee;
    
    document.getElementById('cart-subtotal').innerHTML = `${subtotal} EGP`;
    document.getElementById('cart-delivery').innerHTML = `${deliveryFee} EGP`;
    document.getElementById('cart-total').innerHTML = `${total} EGP`;
    
    // Update labels
    document.getElementById('summary-subtotal-label').innerHTML = currentLang === 'en' ? 'Subtotal' : 'المجموع الفرعي';
    document.getElementById('summary-delivery-label').innerHTML = currentLang === 'en' ? 'Delivery Fee' : 'رسوم التوصيل';
    document.getElementById('summary-total-label').innerHTML = currentLang === 'en' ? 'Total' : 'الإجمالي';
    document.getElementById('clear-cart-btn').innerHTML = currentLang === 'en' ? 'Clear Cart' : 'مسح السلة';
    document.getElementById('checkout-btn').innerHTML = currentLang === 'en' ? 'Proceed to Checkout' : 'المتابعة للدفع';
    document.getElementById('secure-checkout').innerHTML = currentLang === 'en' ? 'Secure checkout powered by Saydaleytak' : 'الدفع الآمن من صيدليتك';
}

function changeCartItemQuantity(index, delta) {
    let cart = getCart();
    const products = getProducts();
    const product = products.find(p => p.id === cart[index].id);
    
    const newQty = cart[index].quantity + delta;
    
    if (newQty < 1) return;
    if (product && newQty > product.stock) {
        showToast('Maximum stock reached!', 'error');
        return;
    }
    
    cart[index].quantity = newQty;
    saveCart(cart);
    renderCart();
}

function removeFromCart(index) {
    let cart = getCart();
    cart.splice(index, 1);
    saveCart(cart);
    renderCart();
}

function clearCart() {
    if (confirm(currentLang === 'en' ? 'Clear entire cart?' : 'مسح السلة بالكامل؟')) {
        saveCart([]);
        renderCart();
    }
}

function proceedToCheckout() {
    const cart = getCart();
    if (cart.length === 0) {
        showToast('Cart is empty!', 'error');
        return;
    }
    
    const modal = document.getElementById('checkout-modal');
    modal.style.display = 'flex';
    modal.classList.remove('hidden');
    
    // Set total
    let subtotal = 0;
    cart.forEach(item => subtotal += item.price * item.quantity);
    const total = subtotal + 35;
    
    document.getElementById('checkout-total').innerHTML = `${total} EGP`;
    
    // Pre-fill some fields (if needed)
    const nameInput = document.getElementById('checkout-name');
    if (!nameInput.value) nameInput.value = '';
}

function hideCheckoutModal() {
    const modal = document.getElementById('checkout-modal');
    modal.style.display = 'none';
    modal.classList.add('hidden');
}

function submitOrder(e) {
    e.preventDefault();
    
    const cart = getCart();
    if (cart.length === 0) return;
    
    const name = document.getElementById('checkout-name').value.trim();
    const phone = document.getElementById('checkout-phone').value.trim();
    const city = document.getElementById('checkout-city').value.trim();
    const address = document.getElementById('checkout-address').value.trim();
    const notes = document.getElementById('checkout-notes').value.trim();
    
    // Build order summary
    let orderText = `🛒 *Saydaleytak Order*\n\n`;
    orderText += `*Customer:* ${name}\n`;
    orderText += `*Phone:* ${phone}\n`;
    orderText += `*Address:* ${address}, ${city}\n`;
    
    if (notes) orderText += `*Notes:* ${notes}\n`;
    
    orderText += `\n*Items:*\n`;
    
    let subtotal = 0;
    
    cart.forEach(item => {
        const itemName = currentLang === 'en' ? item.nameEn : item.nameAr;
        const itemTotal = item.price * item.quantity;
        subtotal += itemTotal;
        
        orderText += `• ${itemName} ×${item.quantity} = ${itemTotal} EGP\n`;
    });
    
    const delivery = 35;
    const total = subtotal + delivery;
    
    orderText += `\n*Subtotal:* ${subtotal} EGP\n`;
    orderText += `*Delivery:* ${delivery} EGP\n`;
    orderText += `*Total:* ${total} EGP\n`;
    orderText += `\n📍 *Order Date:* ${new Date().toLocaleDateString()}`;
    
    // Encode the message
    const encodedText = encodeURIComponent(orderText);
    
    // WhatsApp number
    const whatsappNumber = '1128182537';
    
    // Create WhatsApp URL
    const whatsappURL = `https://wa.me/${whatsappNumber}?text=${encodedText}`;
    
    // Clear cart
    saveCart([]);
    
    // Close modal
    hideCheckoutModal();
    
    // Show confirmation toast
    showToast('Redirecting to WhatsApp...', 'success');
    
    // Redirect to WhatsApp
    setTimeout(() => {
        window.open(whatsappURL, '_blank');
        
        // Show final confirmation
        setTimeout(() => {
            showToast('Order placed successfully! Thank you.', 'success');
            
            // Go back to home
            showView('home');
        }, 1200);
    }, 800);
}

// Admin Panel
function showAdminLogin() {
    const modal = document.getElementById('admin-login-modal');
    modal.style.display = 'flex';
    modal.classList.remove('hidden');
    
    // Clear password input
    document.getElementById('admin-password').value = '';
    document.getElementById('admin-password').focus();
}

function hideAdminLogin() {
    const modal = document.getElementById('admin-login-modal');
    modal.style.display = 'none';
    modal.classList.add('hidden');
}

function verifyAdminPassword() {
    const passwordInput = document.getElementById('admin-password').value;
    const correctPassword = '20072010';
    
    if (passwordInput === correctPassword) {
        hideAdminLogin();
        showAdminPanel();
    } else {
        showToast('Incorrect password!', 'error');
        document.getElementById('admin-password').value = '';
    }
}

let currentAdminTab = 0;

function showAdminPanel() {
    const modal = document.getElementById('admin-panel-modal');
    modal.style.display = 'flex';
    modal.classList.remove('hidden');
    
    // Default tab = products
    switchAdminTab(0);
    
    // Populate initial data
    renderAdminProducts();
}

function hideAdminPanel() {
    const modal = document.getElementById('admin-panel-modal');
    modal.style.display = 'none';
    modal.classList.add('hidden');
    
    // Refresh the store after admin changes
    refreshCurrentView();
}

function switchAdminTab(tabIndex) {
    currentAdminTab = tabIndex;
    
    // Hide all tabs
    document.getElementById('admin-products-tab').classList.add('hidden');
    document.getElementById('admin-categories-tab').classList.add('hidden');
    document.getElementById('admin-banners-tab').classList.add('hidden');
    
    // Deactivate all buttons
    document.querySelectorAll('.admin-tab').forEach(el => el.classList.remove('active'));
    
    // Activate current
    document.getElementById('admin-tab-' + tabIndex).classList.add('active');
    
    if (tabIndex === 0) {
        document.getElementById('admin-products-tab').classList.remove('hidden');
        renderAdminProducts();
    } else if (tabIndex === 1) {
        document.getElementById('admin-categories-tab').classList.remove('hidden');
        renderAdminCategories();
    } else if (tabIndex === 2) {
        document.getElementById('admin-banners-tab').classList.remove('hidden');
        renderAdminBanners();
    }
}

function renderAdminProducts() {
    const tbody = document.getElementById('admin-products-table');
    if (!tbody) return;
    
    const products = getProducts();
    tbody.innerHTML = '';
    
    document.getElementById('admin-product-count').innerHTML = `(${products.length})`;
    
    products.forEach(product => {
        const tr = document.createElement('tr');
        tr.className = `border-b border-gray-100 dark:border-gray-700`;
        
        const name = currentLang === 'en' ? product.nameEn : product.nameAr;
        const catName = getCategoryName(product.category);
        
        tr.innerHTML = `
            <td class="py-3 px-2"><img src="${product.image}" class="w-9 h-9 rounded-2xl object-cover border border-gray-200" /></td>
            <td class="py-3 px-2 font-bold">${name}</td>
            <td class="py-3 px-2 text-xs">${catName}</td>
            <td class="py-3 px-2 font-extrabold text-emerald-700">${product.price} EGP</td>
            <td class="py-3 px-2"><span class="px-3 py-px text-xs rounded-3xl font-bold ${product.stock > 10 ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}">${product.stock}</span></td>
            <td class="py-3 px-2">
                <div class="flex gap-1 justify-center">
                    <button onclick="editProduct('${product.id}'); event.stopImmediatePropagation();" class="px-2.5 py-[3px] text-xs bg-emerald-100 text-emerald-700 hover:bg-emerald-200 rounded-xl"><i class="fa-solid fa-edit"></i></button>
                    <button onclick="deleteProduct('${product.id}'); event.stopImmediatePropagation();" class="px-2.5 py-[3px] text-xs bg-red-100 text-red-700 hover:bg-red-200 rounded-xl"><i class="fa-solid fa-trash"></i></button>
                </div>
            </td>
        `;
        
        tbody.appendChild(tr);
    });
}

function renderAdminCategories() {
    const container = document.getElementById('admin-categories-list');
    container.innerHTML = '';
    
    const categories = getCategories();
    
    categories.forEach(cat => {
        const div = document.createElement('div');
        div.className = `border border-gray-200 dark:border-gray-700 flex items-center justify-between px-4 py-[9px] rounded-3xl text-sm`;
        
        const name = currentLang === 'en' ? cat.nameEn : cat.nameAr;
        
        div.innerHTML = `
            <div class="flex items-center gap-x-3">
                <div class="w-9 h-9 bg-emerald-100 dark:bg-emerald-900 text-emerald-700 flex items-center justify-center rounded-2xl">
                    <i class="fa-solid ${cat.icon}"></i>
                </div>
                <div>
                    <div class="font-bold">${name}</div>
                    <div class="text-emerald-600 text-xs">${cat.id}</div>
                </div>
            </div>
            
            <div>
                <button onclick="deleteCategory('${cat.id}')" class="px-3 py-1 text-red-600 hover:bg-red-100 transition-colors rounded-xl text-xs font-bold">Delete</button>
            </div>
        `;
        
        container.appendChild(div);
    });
}

function renderAdminBanners() {
    const container = document.getElementById('admin-banners-list');
    container.innerHTML = '';
    
    const banners = getBanners();
    
    banners.forEach((banner, idx) => {
        const div = document.createElement('div');
        div.className = `px-4 py-3 border border-gray-200 dark:border-gray-700 flex items-center justify-between rounded-3xl`;
        
        div.innerHTML = `
            <div class="text-sm font-medium pr-4">${currentLang === 'en' ? banner.textEn : banner.textAr}</div>
            
            <div class="flex items-center gap-x-1">
                <button onclick="editBanner(${idx})" class="px-3 py-1 text-xs bg-emerald-100 text-emerald-700 rounded-xl">Edit</button>
                <button onclick="deleteBanner(${idx})" class="px-3 py-1 text-xs bg-red-100 text-red-700 rounded-xl">Delete</button>
            </div>
        `;
        
        container.appendChild(div);
    });
    
    // Pre-fill current offer text
    const currentOffer = document.getElementById('banner-offer-input');
    if (currentOffer && banners.length > 0) {
        currentOffer.value = currentLang === 'en' ? banners[0].textEn : banners[0].textAr;
    }
}

function updateBannerOffer() {
    const input = document.getElementById('banner-offer-input').value.trim();
    if (!input) return;
    
    let banners = getBanners();
    
    if (banners.length > 0) {
        if (currentLang === 'en') {
            banners[0].textEn = input;
        } else {
            banners[0].textAr = input;
        }
    } else {
        banners.push({
            id: 'b1',
            textEn: input,
            textAr: input
        });
    }
    
    saveBanners(banners);
    showToast('Banner offer updated!');
    
    // Refresh homepage if visible
    if (currentView === 'home') renderHome();
}

function addNewBanner() {
    const newBanner = {
        id: 'b' + Date.now(),
        textEn: currentLang === 'en' ? 'New offer! Limited time only' : 'عرض جديد! لفترة محدودة',
        textAr: currentLang === 'ar' ? 'عرض جديد! لفترة محدودة' : 'New offer! Limited time only'
    };
    
    let banners = getBanners();
    banners.push(newBanner);
    saveBanners(banners);
    
    renderAdminBanners();
    showToast('New banner added!');
}

function editBanner(index) {
    const banners = getBanners();
    const banner = banners[index];
    
    const newText = prompt('Edit banner text (current language):', currentLang === 'en' ? banner.textEn : banner.textAr);
    if (!newText) return;
    
    if (currentLang === 'en') banner.textEn = newText;
    else banner.textAr = newText;
    
    saveBanners(banners);
    renderAdminBanners();
}

function deleteBanner(index) {
    if (!confirm('Delete this banner?')) return;
    
    let banners = getBanners();
    banners.splice(index, 1);
    saveBanners(banners);
    renderAdminBanners();
}

function showAddProductModal() {
    // Clear form
    const form = document.getElementById('product-form');
    form.reset();
    document.getElementById('product-id').value = '';
    document.getElementById('product-form-title').innerHTML = 'Add New Product';
    
    // Populate category select
    populateProductCategorySelect();
    
    document.getElementById('product-form-modal').style.display = 'flex';
}

function populateProductCategorySelect() {
    const select = document.getElementById('product-category');
    select.innerHTML = '';
    
    const categories = getCategories();
    categories.forEach(cat => {
        const opt = document.createElement('option');
        opt.value = cat.id;
        opt.textContent = currentLang === 'en' ? cat.nameEn : cat.nameAr;
        select.appendChild(opt);
    });
}

function hideProductFormModal() {
    document.getElementById('product-form-modal').style.display = 'none';
}

function handleImageUpload(e) {
    const file = e.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(ev) {
        // Set image URL in the input
        document.getElementById('product-image').value = ev.target.result;
        
        // Optional: Show preview somewhere if needed
        showToast('Image uploaded successfully!');
    };
    reader.readAsDataURL(file);
}

function saveProduct(e) {
    e.preventDefault();
    
    const products = getProducts();
    const id = document.getElementById('product-id').value || 'p' + Date.now();
    
    const newProduct = {
        id: id,
        nameEn: document.getElementById('product-name-en').value.trim(),
        nameAr: document.getElementById('product-name-ar').value.trim(),
        descEn: document.getElementById('product-desc-en').value.trim(),
        descAr: document.getElementById('product-desc-ar').value.trim(),
        price: parseFloat(document.getElementById('product-price').value),
        stock: parseInt(document.getElementById('product-stock').value),
        category: document.getElementById('product-category').value,
        image: document.getElementById('product-image').value || 'https://picsum.photos/id/1005/300/300',
        usageEn: 'Take as directed by your physician.',
        usageAr: 'استخدم حسب توجيهات الطبيب.',
        dosageEn: 'As prescribed.',
        dosageAr: 'حسب الوصفة الطبية.',
        warningsEn: 'Keep out of reach of children.',
        warningsAr: 'احفظ بعيدًا عن متناول الأطفال.'
    };
    
    // Check if editing existing
    const existingIndex = products.findIndex(p => p.id === id);
    
    if (existingIndex !== -1) {
        // Merge in case of missing fields
        products[existingIndex] = {...products[existingIndex], ...newProduct};
    } else {
        products.push(newProduct);
    }
    
    saveProducts(products);
    
    hideProductFormModal();
    showToast('Product saved successfully!');
    
    // Refresh admin view
    renderAdminProducts();
    
    // If shop/home is open, refresh it
    if (currentView === 'shop' || currentView === 'home') {
        refreshCurrentView();
    }
}

function editProduct(productId) {
    const products = getProducts();
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    // Populate form
    document.getElementById('product-id').value = product.id;
    document.getElementById('product-name-en').value = product.nameEn;
    document.getElementById('product-name-ar').value = product.nameAr;
    document.getElementById('product-desc-en').value = product.descEn || '';
    document.getElementById('product-desc-ar').value = product.descAr || '';
    document.getElementById('product-price').value = product.price;
    document.getElementById('product-stock').value = product.stock;
    document.getElementById('product-image').value = product.image || '';
    
    // Populate categories & select current
    populateProductCategorySelect();
    document.getElementById('product-category').value = product.category;
    
    document.getElementById('product-form-title').innerHTML = 'Edit Product';
    
    // Show modal
    document.getElementById('product-form-modal').style.display = 'flex';
}

function deleteProduct(productId) {
    if (!confirm('Are you sure you want to delete this product?')) return;
    
    let products = getProducts();
    products = products.filter(p => p.id !== productId);
    
    saveProducts(products);
    renderAdminProducts();
    
    // Refresh UI
    if (currentView === 'shop' || currentView === 'home') refreshCurrentView();
    
    showToast('Product deleted.');
}

function showAddCategoryModal() {
    const nameEn = prompt('Category name (English):');
    if (!nameEn) return;
    
    const nameAr = prompt('Category name (Arabic):') || nameEn;
    
    const icon = prompt('Font Awesome icon class (e.g. fa-pills):', 'fa-pills') || 'fa-pills';
    
    const categories = getCategories();
    
    const newCat = {
        id: 'cat' + Date.now(),
        nameEn: nameEn.trim(),
        nameAr: nameAr.trim(),
        icon: icon.trim()
    };
    
    categories.push(newCat);
    saveCategories(categories);
    
    renderAdminCategories();
    
    // Refresh shop filters if needed
    if (currentView === 'shop') {
        const filter = document.getElementById('category-filter');
        if (filter) {
            filter.innerHTML = '<option value="">All Categories</option>';
            populateCategoryFilter(categories);
        }
    }
    
    showToast('Category added!');
}

function deleteCategory(catId) {
    if (!confirm('Delete this category? Products in it will remain.')) return;
    
    let categories = getCategories();
    categories = categories.filter(c => c.id !== catId);
    saveCategories(categories);
    
    renderAdminCategories();
    
    showToast('Category deleted.');
}

function editCategory(catId) {
    // Optional advanced edit (not implemented in UI to keep simple)
    alert('Edit category functionality can be extended further.');
}

// Export / Reset
function exportData() {
    const data = {
        products: getProducts(),
        categories: getCategories(),
        banners: getBanners(),
        cart: getCart()
    };
    
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = `saydaleytak_backup_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showToast('Data exported successfully!');
}

function resetToDefaults() {
    if (!confirm('Reset ALL data to defaults? This cannot be undone.')) return;
    
    localStorage.removeItem('saydaleytak_products');
    localStorage.removeItem('saydaleytak_categories');
    localStorage.removeItem('saydaleytak_banners');
    localStorage.removeItem('saydaleytak_cart');
    
    // Reload page to reset everything
    location.reload();
}

// Desktop Search Handler
function handleSearch(query) {
    if (!query || query.length < 2) return;
    
    // If not on shop view, switch to it
    if (currentView !== 'shop') {
        showView('shop');
        setTimeout(() => {
            const searchInput = document.getElementById('shop-search');
            if (searchInput) {
                searchInput.value = query;
                filterProducts();
            }
        }, 350);
    } else {
        const searchInput = document.getElementById('shop-search');
        if (searchInput) {
            searchInput.value = query;
            filterProducts();
        }
    }
}

// Keyboard shortcuts
document.addEventListener('keydown', function(e) {
    if (e.key === '/' && document.activeElement.tagName === 'BODY') {
        e.preventDefault();
        const search = document.getElementById('desktop-search');
        if (search) search.focus();
    }
    
    if (e.key === 'Escape') {
        const modals = document.querySelectorAll('.fixed.inset-0[style*="flex"]');
        if (modals.length > 0) {
            modals[modals.length - 1].style.display = 'none';
            modals[modals.length - 1].classList.add('hidden');
        }
    }
});

// PWA Service Worker registration (optional but recommended)
function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('sw.js').then(() => {
                console.log('[PWA] Service worker registered.');
            }).catch(err => {
                console.log('[PWA] SW registration failed:', err);
            });
        });
    }
}

// Initialize everything
function initializeApp() {
    // Seed defaults if none exist
    if (!localStorage.getItem('saydaleytak_products')) {
        saveProducts(DEFAULT_PRODUCTS);
    }
    if (!localStorage.getItem('saydaleytak_categories')) {
        saveCategories(DEFAULT_CATEGORIES);
    }
    if (!localStorage.getItem('saydaleytak_banners')) {
        saveBanners(DEFAULT_BANNERS);
    }
    
    // Initialize language/theme
    initializeLanguageAndTheme();
    
    // Render initial home
    renderHome();
    
    // Update cart count
    updateCartCount();
    
    // Show home view by default
    document.getElementById('home-view').classList.remove('hidden');
    currentView = 'home';
    
    // Seed some example data for cart (optional demo)
    // Uncomment if you want an initial demo cart:
    // if (getCart().length === 0) { saveCart([{id:'p1', quantity:2, price:45, nameEn:'Paracetamol 500mg', nameAr:'باراسيتامول 500 مجم', image:'https://picsum.photos/id/1005/300/300'}]); updateCartCount(); }
    
    // Register PWA service worker
    registerServiceWorker();
    
    // Easter egg: logo click shows admin hint
    const logo = document.querySelector('.fa-prescription-bottle-medical');
    if (logo) {
        logo.onclick = () => {
            if (currentLang === 'en') {
                showToast('Tip: Use / to search products.');
            }
        };
    }
    
    // Initial desktop search listener
    const desktopSearch = document.getElementById('desktop-search');
    if (desktopSearch) {
        desktopSearch.onfocus = () => {
            if (currentView !== 'shop') showView('shop');
        };
    }
    
    // Show welcome toast once
    setTimeout(() => {
        if (!localStorage.getItem('saydaleytak_welcome')) {
            showToast('Welcome to Saydaleytak! All changes in Admin saved instantly.');
            localStorage.setItem('saydaleytak_welcome', 'shown');
        }
    }, 4500);
    
    console.log('%c[Saydaleytak] Fully initialized. Ready for production.', 'color:#166534');
}

// Boot the app
initializeApp();