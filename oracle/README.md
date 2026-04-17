# ML Oracle Service

This directory contains a simple FastAPI ML oracle for the rainfall insurance demo.

Quick start:

1. Create and activate a Python virtual environment.

```bash
python -m venv .venv
source .venv/bin/activate  # or .venv\Scripts\activate on Windows
pip install -r requirements.txt
```

2. Run the service:

```bash
uvicorn app:app --reload --host 0.0.0.0 --port 8000
```

3. Predict example (curl):

```bash
curl -X POST "http://localhost:8000/predict" -H "Content-Type: application/json" -d '{"rainfall_30d": 20, "avg_temp": 30}'
```

Notes:
- For demo purposes the model is trained on synthetic data at first run if `model.pkl` is missing.
- In a production setup replace the synthetic data and train on real historical rainfall records.

Signing & submitting reports to the contract (Node.js)
--------------------------------------------------

1. Create a `.env` file in this folder with:

```
ORACLE_PRIVATE_KEY=0x...   # oracle account private key (keep secret)
CONTRACT_ADDRESS=0x...     # deployed RainfallInsurance contract
PROVIDER_URL=http://localhost:8545
```

2. Install dependencies and run the signer script:

```bash
cd oracle
npm install
node sign_and_submit.js true 12345
```

The script signs a message matching the contract's `reportDroughtSigned` verifier
and submits the signed report as a transaction. Use a unique `nonce` to prevent replay.

Automatic reporting from ML model
--------------------------------

You can call the ML model and auto-submit a signed report in one step:

```bash
ORACLE_PRIVATE_KEY=0x... CONTRACT_ADDRESS=0x... PROVIDER_URL=http://localhost:8545 ORACLE_API_URL=http://localhost:8000/predict npm run auto
```

Or provide rainfall and temp values:

```bash
node auto_report.js 15 32
```


