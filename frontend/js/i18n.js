const translations = {
    en: {
        dashboard: "Dashboard",
        workers: "Workers",
        stores: "Stores",
        products: "Products",
        billing: "Billing",
        collections: "Collections",
        reports: "Reports",
        total_sales: "Total Sales",
        pending: "Pending",
        ai_prediction: "AI Prediction",
        login_title: "Wholesale Manager",
        login_subtitle: "Sign in to your account",
        username: "Username",
        password: "Password",
        login_btn: "Login",
        add_worker: "Add Worker",
        add_product: "Add Product",
        search_placeholder: "Search...",
    },
    ta: {
        dashboard: "டாஷ்போர்டு",
        workers: "பணியாளர்கள்",
        stores: "கடைகள்",
        products: "தயாரிப்புகள்",
        billing: "பில்லிங்",
        collections: "வசூல்",
        reports: "அறிக்கைகள்",
        total_sales: "மொத்த விற்பனை",
        pending: "நிலுவையில் உள்ளது",
        ai_prediction: "AI கணிப்பு",
        login_title: "மொத்த விற்பனை மேலாளர்",
        login_subtitle: "உங்கள் கணக்கில் உள்நுழையவும்",
        username: "பயனர் பெயர்",
        password: "கடவுச்சொல்",
        login_btn: "உள்நுழை",
        add_worker: "பணியாளரைச் சேர்",
        add_product: "தயாரிப்பைச் சேர்",
        search_placeholder: "தேடு...",
    }
};

let currentLang = 'en';

function toggleLanguage() {
    currentLang = currentLang === 'en' ? 'ta' : 'en';
    localStorage.setItem('lang', currentLang);
    applyTranslations();
}

function applyTranslations() {
    const t = translations[currentLang];
    const langBtn = document.getElementById('lang-toggle');
    langBtn.innerText = currentLang === 'en' ? 'Tamil' : 'English';

    // Simple key-based replacement for elements with data-i18n attribute
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        if (t[key]) el.innerText = t[key];
    });

    // Update placeholders
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.dataset.i18nPlaceholder;
        if (t[key]) el.placeholder = t[key];
    });
}

// Attach to global app init or export if needed
document.getElementById('lang-toggle').onclick = toggleLanguage;
if (localStorage.getItem('lang')) {
    currentLang = localStorage.getItem('lang');
    applyTranslations();
}
