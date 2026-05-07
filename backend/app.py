import os
from flask import Flask, request, jsonify, send_from_directory
from flask_sqlalchemy import SQLAlchemy
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta
import pandas as pd
from sklearn.linear_model import LinearRegression
import numpy as np

from models import db, User, Worker, Store, Product, Bill, BillItem, Collection

basedir = os.path.abspath(os.path.dirname(__file__))
db_path = os.path.join(basedir, '..', 'database', 'wholesale.db')
os.makedirs(os.path.dirname(db_path), exist_ok=True)

frontend_path = os.path.join(basedir, '..', 'frontend')
app = Flask(__name__, static_folder=frontend_path, static_url_path='')
app.config['SQLALCHEMY_DATABASE_URI'] = 'sqlite:///' + os.path.abspath(db_path)
app.config['SQLALCHEMY_TRACK_MODIFICATIONS'] = False
app.config['JWT_SECRET_KEY'] = 'super-secret-key' # Change in production
app.config['JWT_ACCESS_TOKEN_EXPIRES'] = timedelta(hours=24)

db.init_app(app)
CORS(app)
jwt = JWTManager(app)

# --- Initialization ---
with app.app_context():
    db.create_all()
    # Create default admin if not exists
    if not User.query.filter_by(username='admin').first():
        hashed_pw = generate_password_hash('admin123')
        admin = User(username='admin', password=hashed_pw, role='admin', full_name='System Admin')
        db.session.add(admin)
        db.session.commit()

    # Create mock products
    if not Product.query.first():
        products = [
            Product(name='Rice Bag (25kg)', quantity=100, buying_price=1200, selling_price=1450),
            Product(name='Sugar (50kg)', quantity=50, buying_price=2200, selling_price=2500),
            Product(name='Oil Tin (15L)', quantity=30, buying_price=1800, selling_price=2100),
            Product(name='Dal (10kg)', quantity=8, buying_price=900, selling_price=1100), # Low stock
        ]
        db.session.bulk_save_objects(products)
        
        # Create mock worker
        hashed_worker_pw = generate_password_hash('worker123')
        worker_user = User(username='worker1', password=hashed_worker_pw, role='worker', full_name='John Doe')
        db.session.add(worker_user)
        db.session.commit()
        
        worker = Worker(user_id=worker_user.id, area='Central Market', phone='9876543210')
        db.session.add(worker)
        db.session.commit()
        
        # Create mock stores
        stores = [
            Store(name='Annai Maligai', area='Central Market', phone='9000011111', worker_id=worker.id, pending_amount=15000),
            Store(name='Babu Stores', area='North Street', phone='9000022222', worker_id=worker.id, pending_amount=8000),
        ]
        db.session.bulk_save_objects(stores)
        db.session.commit()

# --- Auth Routes ---
@app.route('/api/login', methods=['POST'])
def login():
    data = request.json
    user = User.query.filter_by(username=data.get('username')).first()
    if user and check_password_hash(user.password, data.get('password')):
        access_token = create_access_token(identity={'id': user.id, 'role': user.role})
        return jsonify({
            'access_token': access_token,
            'role': user.role,
            'user': {'username': user.username, 'full_name': user.full_name}
        }), 200
    return jsonify({'msg': 'Invalid credentials'}), 401

# --- Worker Routes ---
@app.route('/api/workers', methods=['GET', 'POST'])
@jwt_required()
def manage_workers():
    if request.method == 'GET':
        workers = Worker.query.all()
        return jsonify([{
            'id': w.id,
            'full_name': User.query.get(w.user_id).full_name,
            'area': w.area,
            'phone': w.phone
        } for w in workers])
    
    data = request.json
    hashed_pw = generate_password_hash(data.get('password', 'worker123'))
    new_user = User(username=data['username'], password=hashed_pw, role='worker', full_name=data['full_name'])
    db.session.add(new_user)
    db.session.commit()
    
    new_worker = Worker(user_id=new_user.id, area=data['area'], phone=data['phone'])
    db.session.add(new_worker)
    db.session.commit()
    return jsonify({'msg': 'Worker created'}), 201

# --- Product Routes ---
@app.route('/api/products', methods=['GET', 'POST'])
@jwt_required()
def manage_products():
    if request.method == 'GET':
        products = Product.query.all()
        return jsonify([{
            'id': p.id,
            'name': p.name,
            'quantity': p.quantity,
            'buying_price': p.buying_price,
            'selling_price': p.selling_price,
            'low_stock': p.quantity <= p.low_stock_threshold
        } for p in products])
    
    data = request.json
    new_product = Product(
        name=data['name'],
        quantity=data['quantity'],
        buying_price=data['buying_price'],
        selling_price=data['selling_price']
    )
    db.session.add(new_product)
    db.session.commit()
    return jsonify({'msg': 'Product added'}), 201

# --- Store Routes ---
@app.route('/api/stores', methods=['GET', 'POST'])
@jwt_required()
def manage_stores():
    if request.method == 'GET':
        stores = Store.query.all()
        return jsonify([{
            'id': s.id,
            'name': s.name,
            'area': s.area,
            'phone': s.phone,
            'worker_id': s.worker_id,
            'pending_amount': s.pending_amount
        } for s in stores])
    
    data = request.json
    new_store = Store(
        name=data['name'],
        area=data['area'],
        phone=data['phone'],
        worker_id=data.get('worker_id'),
        pending_amount=data.get('pending_amount', 0.0)
    )
    db.session.add(new_store)
    db.session.commit()
    return jsonify({'msg': 'Store added'}), 201

# --- Billing Routes ---
@app.route('/api/bills', methods=['POST'])
@jwt_required()
def create_bill():
    data = request.json
    store = Store.query.get(data['store_id'])
    total = 0
    bill_items = []
    
    for item in data['items']:
        product = Product.query.get(item['product_id'])
        if product.quantity < item['quantity']:
            return jsonify({'msg': f'Insufficient stock for {product.name}'}), 400
        
        price = product.selling_price
        total += price * item['quantity']
        product.quantity -= item['quantity']
        bill_items.append(BillItem(product_id=product.id, quantity=item['quantity'], price_at_time=price))

    remaining = total - data.get('paid_amount', 0)
    new_bill = Bill(
        store_id=store.id,
        total_amount=total,
        paid_amount=data.get('paid_amount', 0),
        remaining_amount=remaining
    )
    db.session.add(new_bill)
    db.session.flush() # Get bill ID
    
    for bi in bill_items:
        bi.bill_id = new_bill.id
        db.session.add(bi)
    
    store.pending_amount += remaining
    db.session.commit()
    return jsonify({'msg': 'Bill generated', 'bill_id': new_bill.id}), 201

# --- AI Prediction Route ---
@app.route('/api/predict/sales', methods=['GET'])
@jwt_required()
def predict_sales():
    # Simple linear regression on daily sales
    bills = Bill.query.all()
    if len(bills) < 5:
        return jsonify({'msg': 'Not enough data for prediction'}), 200
    
    df = pd.DataFrame([{
        'date': b.date_created.date(),
        'amount': b.total_amount
    } for b in bills])
    
    df_daily = df.groupby('date').sum().reset_index()
    df_daily['day_index'] = (df_daily['date'] - df_daily['date'].min()).apply(lambda x: x.days)
    
    X = df_daily[['day_index']].values
    y = df_daily['amount'].values
    
    model = LinearRegression()
    model.fit(X, y)
    
    next_day = df_daily['day_index'].max() + 1
    prediction = model.predict([[next_day]])[0]
    
    return jsonify({
        'predicted_sales_next_day': round(max(0, prediction), 2),
        'trend': 'up' if model.coef_[0] > 0 else 'down'
    })

@app.route('/api/predict/delays', methods=['GET'])
@jwt_required()
def predict_delays():
    stores = Store.query.all()
    delays = []
    for s in stores:
        # Simplified prediction: if pending amount > 10000 and has more than 2 unpaid bills
        unpaid_count = Bill.query.filter_by(store_id=s.id).filter(Bill.remaining_amount > 0).count()
        risk = "Low"
        if s.pending_amount > 15000 or unpaid_count > 3:
            risk = "High"
        elif s.pending_amount > 5000 or unpaid_count > 1:
            risk = "Medium"
        
        delays.append({
            'store_name': s.name,
            'pending_amount': s.pending_amount,
            'risk_level': risk
        })
    return jsonify(delays)

@app.route('/api/analytics/top-products', methods=['GET'])
@jwt_required()
def top_products():
    # Sum up quantities from BillItems
    top = db.session.query(Product.name, db.func.sum(BillItem.quantity).label('total'))\
        .join(BillItem).group_by(Product.id).order_by(db.desc('total')).limit(5).all()
    return jsonify([{'name': name, 'sold': total} for name, total in top])

# --- Serve Frontend ---
@app.route('/')
def serve_frontend():
    return send_from_directory(frontend_path, 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory(frontend_path, path)

if __name__ == '__main__':
    app.run(debug=True, port=5000)
