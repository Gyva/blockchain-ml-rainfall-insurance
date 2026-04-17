"""Utility: train and save a model to model.pkl using synthetic data.
Run: python train_model.py
"""
from app import train_model

if __name__ == '__main__':
    clf = train_model()
    print('Model trained and saved to model.pkl')
