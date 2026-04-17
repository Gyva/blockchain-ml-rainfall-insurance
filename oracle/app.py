from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np
import pandas as pd
import os
from joblib import dump, load
from sklearn.ensemble import RandomForestClassifier

MODEL_PATH = 'model.pkl'

class Observation(BaseModel):
    rainfall_30d: float  # total rainfall in mm over last 30 days
    avg_temp: float      # average temperature during period (C)

app = FastAPI(title='Rainfall Oracle (ML)')

# Allow CORS so the frontend can call this API from the browser
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def train_model(path=MODEL_PATH):
    # Generate synthetic training data for demo purposes
    rng = np.random.default_rng(42)
    n = 2000
    rainfall = rng.normal(loc=100, scale=60, size=n).clip(0)
    avg_temp = rng.normal(loc=25, scale=6, size=n)
    # Define drought when rainfall is very low (domain heuristic)
    drought = (rainfall < 40).astype(int)

    X = pd.DataFrame({'rainfall_30d': rainfall, 'avg_temp': avg_temp})
    y = drought

    clf = RandomForestClassifier(n_estimators=100, random_state=42)
    clf.fit(X, y)
    dump(clf, path)
    return clf


def get_model():
    if os.path.exists(MODEL_PATH):
        try:
            return load(MODEL_PATH)
        except Exception:
            pass
    return train_model(MODEL_PATH)


model = get_model()


@app.get('/')
def root():
    return {'service': 'rainfall-oracle', 'status': 'ready'}


@app.post('/predict')
def predict(obs: Observation):
    X = np.array([[obs.rainfall_30d, obs.avg_temp]])
    prob = model.predict_proba(X)[0][1] if hasattr(model, 'predict_proba') else float(model.predict(X)[0])
    drought = bool(prob >= 0.5)
    return {'drought': drought, 'probability': float(prob)}


@app.post('/report')
def report(obs: Observation):
    # Convenience endpoint: predict and return boolean drought (used by contract owner/oracle)
    res = predict(obs)
    return res
