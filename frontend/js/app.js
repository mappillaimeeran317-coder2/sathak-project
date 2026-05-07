const app = {
    currentView: 'dashboard',
    
    init: () => {
        // Always attach login form listener
        document.getElementById('login-form').onsubmit = async (e) => {
            e.preventDefault();
            const u = document.getElementById('username').value;
            const p = document.getElementById('password').value;
            await auth.login(u, p);
        };

        if (!auth.isLoggedIn()) {
            app.showView('login-page');
            return;
        }
        
        app.showView('main-shell');
        app.setupEventListeners();
        app.loadDashboard();
        app.updateUIForRole();
    },

    showView: (id) => {
        document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
        document.getElementById(id).classList.remove('hidden');
    },

    switchSubView: (viewName) => {
        document.querySelectorAll('.sub-view').forEach(v => v.classList.add('hidden'));
        document.getElementById(`${viewName}-view`).classList.remove('hidden');
        document.getElementById('view-title').innerText = viewName.charAt(0).toUpperCase() + viewName.slice(1);
        
        // Update sidebar active state
        document.querySelectorAll('#sidebar nav li').forEach(li => {
            li.classList.toggle('active', li.dataset.view === viewName);
        });

        app.loadViewData(viewName);
    },

    setupEventListeners: () => {
        // Sidebar Navigation
        document.querySelectorAll('#sidebar nav li').forEach(li => {
            li.onclick = () => app.switchSubView(li.dataset.view);
        });

        // Logout
        document.getElementById('logout-btn').onclick = () => auth.logout();

        // Theme Toggle
        document.getElementById('theme-toggle').onclick = () => {
            document.body.classList.toggle('light-theme');
            const icon = document.querySelector('#theme-toggle i');
            icon.className = document.body.classList.contains('light-theme') ? 'fas fa-sun' : 'fas fa-moon';
        };

        // Worker Form
        document.getElementById('worker-form').onsubmit = async (e) => {
            e.preventDefault();
            const data = {
                username: document.getElementById('w-username').value,
                full_name: document.getElementById('w-name').value,
                area: document.getElementById('w-area').value,
                phone: document.getElementById('w-phone').value
            };
            await api.addWorker(data);
            closeModal('worker-modal');
            app.loadViewData('workers');
        };

        // Billing Form
        document.getElementById('billing-form').onsubmit = async (e) => {
            e.preventDefault();
            const store_id = document.getElementById('bill-store').value;
            const paid_amount = parseFloat(document.getElementById('bill-paid').value);
            const items = [];
            document.querySelectorAll('.bill-row').forEach(row => {
                items.push({
                    product_id: row.querySelector('.item-select').value,
                    quantity: parseInt(row.querySelector('.item-qty').value)
                });
            });

            const res = await api.createBill({ store_id, items, paid_amount });
            if (res && res.bill_id) {
                alert('Bill Generated!');
                app.generatePaymentQR(store_id, document.getElementById('bill-total').innerText);
            }
        };
    },

    updateUIForRole: () => {
        const role = auth.getRole();
        document.querySelectorAll('.admin-only').forEach(el => {
            el.style.display = role === 'admin' ? 'flex' : 'none';
        });
        const user = JSON.parse(localStorage.getItem('user'));
        document.getElementById('user-name').innerText = user.full_name;
    },

    loadDashboard: () => {
        dashboard.initCharts();
        dashboard.updateStats();
    },

    loadViewData: async (view) => {
        if (view === 'workers') {
            const workers = await api.getWorkers();
            const tbody = document.querySelector('#workers-table tbody');
            tbody.innerHTML = workers.map(w => `
                <tr>
                    <td>${w.full_name}</td>
                    <td>${w.area}</td>
                    <td>${w.phone}</td>
                    <td><button class="btn-sm"><i class="fas fa-edit"></i></button></td>
                </tr>
            `).join('');
        } else if (view === 'products') {
            const products = await api.getProducts();
            const tbody = document.querySelector('#products-table tbody');
            tbody.innerHTML = products.map(p => `
                <tr>
                    <td>${p.name}</td>
                    <td>${p.quantity}</td>
                    <td>₹${p.buying_price}</td>
                    <td>₹${p.selling_price}</td>
                    <td><span class="badge ${p.low_stock ? 'danger' : 'success'}">${p.low_stock ? 'Low Stock' : 'In Stock'}</span></td>
                </tr>
            `).join('');
        } else if (view === 'billing') {
            const stores = await api.getStores();
            const select = document.getElementById('bill-store');
            select.innerHTML = stores.map(s => `<option value="${s.id}">${s.name} (${s.area})</option>`).join('');
            if (document.querySelectorAll('.bill-row').length === 0) addBillRow();
        }
    },

    generatePaymentQR: (storeId, amount) => {
        const qrContainer = document.getElementById('qr-container');
        const qrcodeDiv = document.getElementById('qrcode');
        qrcodeDiv.innerHTML = "";
        qrContainer.classList.remove('hidden');
        
        // Mock UPI URL for demonstration
        const upiUrl = `upi://pay?pa=wholesale@bank&pn=SmartWholesale&am=${amount}&cu=INR`;
        new QRCode(qrcodeDiv, {
            text: upiUrl,
            width: 128,
            height: 128
        });
    }
};

// Global Helpers
function openModal(id) { document.getElementById(id).classList.remove('hidden'); }
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

async function addBillRow() {
    const products = await api.getProducts();
    const row = document.createElement('div');
    row.className = 'bill-row form-row';
    row.innerHTML = `
        <select class="item-select" onchange="updateBillTotal()" required>
            ${products.map(p => `<option value="${p.id}" data-price="${p.selling_price}">${p.name} (₹${p.selling_price})</option>`).join('')}
        </select>
        <input type="number" class="item-qty" value="1" min="1" onchange="updateBillTotal()" required>
        <button type="button" onclick="this.parentElement.remove(); updateBillTotal();"><i class="fas fa-trash"></i></button>
    `;
    document.getElementById('bill-items').appendChild(row);
    updateBillTotal();
}

function updateBillTotal() {
    let total = 0;
    document.querySelectorAll('.bill-row').forEach(row => {
        const select = row.querySelector('.item-select');
        const price = parseFloat(select.options[select.selectedIndex].dataset.price);
        const qty = parseInt(row.querySelector('.item-qty').value);
        total += price * qty;
    });
    document.getElementById('bill-total').innerText = total.toFixed(2);
}

function filterTable(tableId, query) {
    const rows = document.querySelectorAll(`#${tableId} tbody tr`);
    rows.forEach(row => {
        const text = row.innerText.toLowerCase();
        row.style.display = text.includes(query.toLowerCase()) ? '' : 'none';
    });
}

// Start App
window.onload = () => app.init();
