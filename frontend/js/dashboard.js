const dashboard = {
    initCharts: () => {
        const salesCtx = document.getElementById('salesChart').getContext('2d');
        const collectionCtx = document.getElementById('collectionChart').getContext('2d');

        new Chart(salesCtx, {
            type: 'line',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [{
                    label: 'Sales (₹)',
                    data: [12000, 19000, 3000, 5000, 20000, 30000, 45000],
                    borderColor: '#6366f1',
                    tension: 0.4,
                    fill: true,
                    backgroundColor: 'rgba(99, 102, 241, 0.1)'
                }]
            },
            options: { responsive: true, plugins: { legend: { display: false } } }
        });

        new Chart(collectionCtx, {
            type: 'doughnut',
            data: {
                labels: ['Collected', 'Pending'],
                datasets: [{
                    data: [75, 25],
                    backgroundColor: ['#22c55e', '#f59e0b'],
                    borderWidth: 0
                }]
            },
            options: { responsive: true, cutout: '70%' }
        });
    },
    updateStats: async () => {
        // In a real app, these would come from an aggregate API
        document.getElementById('total-sales').innerText = '₹1,24,000';
        document.getElementById('pending-amount').innerText = '₹32,500';
        
        const prediction = await api.getSalesPrediction();
        if (prediction && prediction.predicted_sales_next_day) {
            document.getElementById('ai-prediction').innerText = `₹${prediction.predicted_sales_next_day} (${prediction.trend})`;
        }

        const risks = await api.getPaymentRisks();
        if (risks) {
            const riskList = document.getElementById('risk-list');
            riskList.innerHTML = risks.map(r => `
                <div class="risk-item">
                    <span>${r.store_name}</span>
                    <span class="risk-badge ${r.risk_level.toLowerCase()}">${r.risk_level} Risk</span>
                </div>
            `).join('');
        }

        const top = await api.getTopProducts();
        if (top) {
            const topList = document.getElementById('top-products-list');
            topList.innerHTML = top.map(p => `
                <li>${p.name} <span>${p.sold} sold</span></li>
            `).join('');
        }
    }
};
