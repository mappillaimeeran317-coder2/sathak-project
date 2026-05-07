const API_BASE = 'http://127.0.0.1:5000/api';

const api = {
    async request(endpoint, method = 'GET', body = null) {
        const token = localStorage.getItem('token');
        const headers = {
            'Content-Type': 'application/json'
        };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const options = { method, headers };
        if (body) options.body = JSON.stringify(body);

        const response = await fetch(`${API_BASE}${endpoint}`, options);
        if (response.status === 401) {
            auth.logout();
            return;
        }
        return await response.json();
    },

    login: (credentials) => api.request('/login', 'POST', credentials),
    getWorkers: () => api.request('/workers'),
    addWorker: (data) => api.request('/workers', 'POST', data),
    getProducts: () => api.request('/products'),
    addProduct: (data) => api.request('/products', 'POST', data),
    getStores: () => api.request('/stores'),
    addStore: (data) => api.request('/stores', 'POST', data),
    createBill: (data) => api.request('/bills', 'POST', data),
    getSalesPrediction: () => api.request('/predict/sales'),
    getPaymentRisks: () => api.request('/predict/delays'),
    getTopProducts: () => api.request('/analytics/top-products'),
};
