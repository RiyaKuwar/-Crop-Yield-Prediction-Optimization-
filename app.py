from flask import Flask, request, jsonify
from flask_cors import CORS
from datetime import datetime
from pymongo import MongoClient
from werkzeug.security import generate_password_hash, check_password_hash
import os
import random

app = Flask(__name__)
CORS(app)  # This allows your frontend to talk to this backend

# --- MongoDB setup ---
MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
mongo_client = MongoClient(MONGO_URI)
mongo_db = mongo_client["crop_project"]
predictions_col = mongo_db["predictions"]
optimizations_col = mongo_db["optimizations"]
users_col = mongo_db["users"]


@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "status": "ok",
        "message": "Flask API is running. Use POST /predict for predictions.",
        "endpoints": {
            "health": "/health",
            "predict": "/predict"
        }
    })


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


# ---- Auth (MongoDB) ----
@app.route("/signup", methods=["POST"])
def signup():
    data = request.json or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not name or not email or not password:
        return jsonify({"error": "Name, email, and password are required."}), 400

    user_doc = {
        "name": name,
        "email": email,
        "passwordHash": generate_password_hash(password),
        "createdAt": datetime.utcnow()
    }
    result = users_col.insert_one(user_doc)
    return jsonify({
        "_id": str(result.inserted_id),
        "name": name,
        "email": email
    }), 201


@app.route("/login", methods=["POST"])
def login():
    data = request.json or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    if not email or not password:
        return jsonify({"error": "Email and password are required."}), 400

    # Demo user support (also stored in DB so it "shows")
    if email == "farmer@example.com":
        demo = users_col.find_one({"email": email})
        if not demo:
            users_col.insert_one({
                "name": "Rupali",
                "email": email,
                "passwordHash": generate_password_hash("farmer123"),
                "createdAt": datetime.utcnow()
            })
            demo = users_col.find_one({"email": email})

    user = users_col.find_one({"email": email})
    if not user:
        return jsonify({"error": "User not found. Please sign up."}), 404

    if not check_password_hash(user.get("passwordHash", ""), password):
        return jsonify({"error": "Invalid credentials."}), 401

    return jsonify({
        "_id": str(user["_id"]),
        "name": user.get("name", ""),
        "email": user.get("email", "")
    })


@app.route("/users", methods=["GET"])
def list_users():
    """For demo/testing: view last 50 users in MongoDB (no passwords)."""
    try:
        docs = list(users_col.find({}, {"passwordHash": 0}).sort("createdAt", -1).limit(50))
        for d in docs:
            d["_id"] = str(d["_id"])
        return jsonify(docs)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

# Mock crop standards (simulating what you have in script.js)
CROP_STANDARDS = {
    'Maize': {'baseYield': 25000, 'idealRain': 1000, 'idealTemp': 25},
    'Potatoes': {'baseYield': 180000, 'idealRain': 700, 'idealTemp': 18},
    'Rice': {'baseYield': 40000, 'idealRain': 1500, 'idealTemp': 28},
    'Wheat': {'baseYield': 30000, 'idealRain': 600, 'idealTemp': 20},
    'Soybeans': {'baseYield': 25000, 'idealRain': 800, 'idealTemp': 24},
    'Sorghum': {'baseYield': 15000, 'idealRain': 500, 'idealTemp': 30},
    'Cassava': {'baseYield': 100000, 'idealRain': 1200, 'idealTemp': 26},
    'Yams': {'baseYield': 90000, 'idealRain': 1300, 'idealTemp': 27},
    'Sweet potatoes': {'baseYield': 120000, 'idealRain': 900, 'idealTemp': 23},
    'Plantains and others': {'baseYield': 70000, 'idealRain': 1800, 'idealTemp': 28}
}

@app.route('/predict', methods=['GET', 'POST'])
def predict():
    if request.method == 'GET':
        return jsonify({
            "message": "Use POST /predict with JSON body.",
            "example_body": {
                "crop": "Maize",
                "rainfall": 1000,
                "pesticides": 50,
                "temperature": 25
            }
        }), 200

    data = request.json
    crop = data.get('crop')
    rain = float(data.get('rainfall', 0))
    pest = float(data.get('pesticides', 0))
    temp = float(data.get('temperature', 0))

    if crop not in CROP_STANDARDS:
        return jsonify({'error': 'Invalid crop'}), 400

    standard = CROP_STANDARDS[crop]
    yield_val = standard['baseYield']
    tips = []

    # Simple logic (matching your script.js logic)
    rain_diff = abs(rain - standard['idealRain'])
    rain_deviation = rain_diff / standard['idealRain']

    if rain_deviation > 0.5:
        yield_val *= 0.6
        if rain < standard['idealRain']:
            tips.append(f"Rainfall is significantly low for {crop}. Consider efficient irrigation.")
        else:
            tips.append(f"Rainfall is very high. Ensure proper drainage.")
    
    temp_diff = abs(temp - standard['idealTemp'])
    if temp_diff > 10:
        yield_val *= 0.5
        tips.append("Temperature is extreme. Consider shade nets.")
    
    # Random factor for realism
    yield_val = int(yield_val * (0.9 + random.random() * 0.2))

    status = 'High Yield'
    if yield_val < standard['baseYield'] * 0.5:
        status = 'Low Yield'
    elif yield_val < standard['baseYield'] * 0.85:
        status = 'Medium Yield'

    # Save prediction to MongoDB
    try:
        doc = {
            "crop": crop,
            "rainfall": rain,
            "pesticides": pest,
            "temperature": temp,
            "yieldValue": yield_val,
            "status": status,
            "tips": tips,
            "createdAt": datetime.utcnow()
        }
        predictions_col.insert_one(doc)
    except Exception as e:
        # Don't break API if DB fails; just log
        print("MongoDB insert failed:", e)

    return jsonify({
        'yieldValue': yield_val,
        'status': status,
        'tips': tips,
        'explanation': f"Based on {temp}°C temperature and {rain}mm rainfall, expected yield is {status}."
    })


@app.route("/predictions", methods=["GET"])
def list_predictions():
    """Simple endpoint to see saved predictions from MongoDB."""
    try:
        docs = list(predictions_col.find().sort("createdAt", -1).limit(20))
        for d in docs:
            d["_id"] = str(d["_id"])
        return jsonify(docs)
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/optimization", methods=["POST", "GET"])
def optimization():
    """
    Store or list optimization requests/results.
    - POST: save one optimization run
    - GET:  return last 20 optimization records
    """
    if request.method == "GET":
        try:
            docs = list(optimizations_col.find().sort("createdAt", -1).limit(20))
            for d in docs:
                d["_id"] = str(d["_id"])
            return jsonify(docs)
        except Exception as e:
            return jsonify({"error": str(e)}), 500

    data = request.json or {}
    area = data.get("area")
    rainfall = data.get("rainfall")
    temperature = data.get("temperature")
    best_crop = data.get("bestCrop")

    try:
        doc = {
            "area": area,
            "rainfall": rainfall,
            "temperature": temperature,
            "bestCrop": best_crop,
            "createdAt": datetime.utcnow()
        }
        optimizations_col.insert_one(doc)
    except Exception as e:
        print("MongoDB optimization insert failed:", e)

    return jsonify({"status": "ok"})

if __name__ == '__main__':
    print("\n=== Crop Project URLs ===")
    print("API Home:    http://127.0.0.1:8000/")
    print("API Health:  http://127.0.0.1:8000/health")
    print("API Predict: http://127.0.0.1:8000/predict   (POST)")
    print("Optimization : http://127.0.0.1:8000/optimization")
    print("Frontend:    http://127.0.0.1:5500/index.html")
    app.run(debug=True, port=8000)

