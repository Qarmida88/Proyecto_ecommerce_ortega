"""Modelos didácticos de recomendación para Kimita.

Los registros sintéticos se generan con semilla fija. No representan compradores reales.
Ejecución: python modelos/train_recommender.py
Requisitos: pandas, numpy, scikit-learn.
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import accuracy_score, classification_report
from sklearn.preprocessing import StandardScaler
from sklearn.cluster import KMeans

ROOT = Path(__file__).resolve().parents[1]
PRODUCTS = json.loads((ROOT / "data/products.json").read_text(encoding="utf-8"))
OUT = ROOT / "data/recommendations.json"
RNG = np.random.default_rng(42)
CATEGORIES = ["animales", "personajes", "mini"]

# Dataset sintético supervisado: la preferencia declarada es la etiqueta de clase.
rows = []
for _ in range(900):
    interest = RNG.choice(CATEGORIES)
    budget = int(RNG.choice([8000, 15000, 22000, 30000, 60000]))
    size = int(RNG.choice([8, 10, 14, 20, 25, 30, 60]))
    chenille = int(RNG.integers(0, 2))
    gift = int(RNG.integers(0, 2))
    # Una fracción pequeña de ruido hace que el conjunto no sea una copia perfecta de la regla.
    label = interest if RNG.random() > 0.035 else RNG.choice([c for c in CATEGORIES if c != interest])
    rows.append({
        "budget_clp": budget,
        "desired_size_cm": size,
        "prefers_chenille": chenille,
        "shopping_for_gift": gift,
        "interest_animals": int(interest == "animales"),
        "interest_characters": int(interest == "personajes"),
        "interest_mini": int(interest == "mini"),
        "target_category": label,
    })
synthetic = pd.DataFrame(rows)
synthetic.to_csv(ROOT / "modelos/synthetic_profiles.csv", index=False, encoding="utf-8-sig")

feature_cols = ["budget_clp", "desired_size_cm", "prefers_chenille", "shopping_for_gift",
                "interest_animals", "interest_characters", "interest_mini"]
X = synthetic[feature_cols]
y = synthetic["target_category"]
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y
)
classifier = RandomForestClassifier(n_estimators=180, max_depth=8, random_state=42,
                                    class_weight="balanced")
classifier.fit(X_train, y_train)
pred = classifier.predict(X_test)
accuracy = float(accuracy_score(y_test, pred))

# K-Means no supervisado: agrupa productos por precio, tamaño, material y categoría.
cat_code = {"animales": 0, "personajes": 1, "mini": 2}
product_features = pd.DataFrame([{
    "price_clp": p["price"],
    "size_cm": p["sizeCm"],
    "chenille": int("chenille" in p["material"].lower()),
    "category_code": cat_code[p["category"]],
} for p in PRODUCTS])
scaler = StandardScaler()
X_products_scaled = scaler.fit_transform(product_features)
kmeans = KMeans(n_clusters=3, random_state=42, n_init=20)
cluster_labels = kmeans.fit_predict(X_products_scaled)

# Dos perfiles de demostración. Se usan como entradas del clasificador y del agrupamiento.
profiles = {
    "regalo": {
        "label": "Busco un regalo",
        "budget_clp": 30000,
        "desired_size_cm": 25,
        "prefers_chenille": 1,
        "shopping_for_gift": 1,
        "interest_animals": 1,
        "interest_characters": 0,
        "interest_mini": 0,
        "max_price": 30000,
        "preferred_material": "Hilo chenille",
    },
    "coleccionista": {
        "label": "Soy coleccionista",
        "budget_clp": 22000,
        "desired_size_cm": 20,
        "prefers_chenille": 0,
        "shopping_for_gift": 0,
        "interest_animals": 0,
        "interest_characters": 1,
        "interest_mini": 0,
        "max_price": 22000,
        "preferred_material": "Hilo acrílico",
    },
}

results = {
    "about": {
        "data_type": "synthetic",
        "seed": 42,
        "supervised_model": "RandomForestClassifier",
        "supervised_accuracy_test": round(accuracy, 4),
        "unsupervised_model": "KMeans",
        "kmeans_clusters": 3,
        "warning": "Datos sintéticos para demostración académica; no representan preferencias reales.",
    },
    "product_clusters": {p["id"]: int(cluster_labels[i]) for i, p in enumerate(PRODUCTS)},
    "profiles": {},
}

for profile_id, profile in profiles.items():
    row = pd.DataFrame([{k: profile[k] for k in feature_cols}])
    predicted_category = str(classifier.predict(row)[0])
    probabilities = classifier.predict_proba(row)[0]
    probability_by_class = {str(c): round(float(v), 4)
                            for c, v in zip(classifier.classes_, probabilities)}

    # El vector del perfil se proyecta en el espacio estandarizado de productos para
    # identificar el cluster cuyo centro es más cercano a sus preferencias de precio/tamaño/material.
    target_category_code = cat_code[predicted_category]
    target_vector = pd.DataFrame([{
        "price_clp": profile["budget_clp"],
        "size_cm": profile["desired_size_cm"],
        "chenille": profile["prefers_chenille"],
        "category_code": target_category_code,
    }])
    target_scaled = scaler.transform(target_vector)
    target_cluster = int(kmeans.predict(target_scaled)[0])

    scored = []
    for i, p in enumerate(PRODUCTS):
        if p["stock"] <= 0 or p["price"] > profile["max_price"]:
            continue
        same_category = p["category"] == predicted_category
        if not same_category:
            continue
        same_cluster = int(cluster_labels[i]) == target_cluster
        within_budget = p["price"] <= profile["max_price"]
        price_gap = abs(p["price"] - profile["budget_clp"]) / max(profile["budget_clp"], 1)
        size_gap = abs(p["sizeCm"] - profile["desired_size_cm"]) / max(profile["desired_size_cm"], 1)
        material_match = int(profile["prefers_chenille"] == int("chenille" in p["material"].lower()))
        score = (100 if same_category else 0) + (20 if same_cluster else 0) + (8 if within_budget else 0) + (5 * material_match) - (12 * price_gap) - (10 * size_gap)
        scored.append((score, p["id"], same_category, same_cluster))
    scored.sort(reverse=True)
    recommended = [item[1] for item in scored[:4]]

    results["profiles"][profile_id] = {
        "label": profile["label"],
        "input": {k: profile[k] for k in ["budget_clp", "desired_size_cm", "preferred_material"]},
        "predicted_category": predicted_category,
        "class_probabilities": probability_by_class,
        "selected_cluster": target_cluster,
        "recommended_product_ids": recommended,
        "method": "Categoría predicha por Random Forest + afinidad de cluster K-Means + ajuste por presupuesto/tamaño/material.",
    }

# Perfiles adicionales que consume el selector interactivo de la tienda.
# La preferencia elegida por la persona se codifica como entrada del clasificador;
# K-Means aporta afinidad de grupo y el presupuesto limita el conjunto elegible.
results["finder_profiles"] = {}
budget_profiles = {
    "under10000": {"budget_clp": 10000, "desired_size_cm": 10, "max_price": 10000},
    "10to20": {"budget_clp": 20000, "desired_size_cm": 20, "max_price": 20000},
    "over20": {"budget_clp": 60000, "desired_size_cm": 30, "max_price": 60000},
    "any": {"budget_clp": 60000, "desired_size_cm": 25, "max_price": 60000},
}
for category in CATEGORIES:
    for budget_key, budget_data in budget_profiles.items():
        interest = {
            "interest_animals": int(category == "animales"),
            "interest_characters": int(category == "personajes"),
            "interest_mini": int(category == "mini"),
        }
        prefers_chenille = int(category == "animales")
        finder_input = {
            "budget_clp": budget_data["budget_clp"],
            "desired_size_cm": budget_data["desired_size_cm"],
            "prefers_chenille": prefers_chenille,
            "shopping_for_gift": 1,
            **interest,
        }
        finder_row = pd.DataFrame([{k: finder_input[k] for k in feature_cols}])
        predicted_category = str(classifier.predict(finder_row)[0])
        target_vector = pd.DataFrame([{
            "price_clp": budget_data["budget_clp"],
            "size_cm": budget_data["desired_size_cm"],
            "chenille": prefers_chenille,
            "category_code": cat_code[predicted_category],
        }])
        target_cluster = int(kmeans.predict(scaler.transform(target_vector))[0])
        scored = []
        for i, product in enumerate(PRODUCTS):
            if product["category"] != category or product["price"] > budget_data["max_price"]:
                continue
            same_cluster = int(cluster_labels[i]) == target_cluster
            price_gap = abs(product["price"] - budget_data["budget_clp"]) / max(budget_data["budget_clp"], 1)
            size_gap = abs(product["sizeCm"] - budget_data["desired_size_cm"]) / max(budget_data["desired_size_cm"], 1)
            material_match = int(prefers_chenille == int("chenille" in product["material"].lower()))
            score = (100 if product["category"] == predicted_category else 0) + (20 if same_cluster else 0) + (5 * material_match) - (12 * price_gap) - (10 * size_gap)
            scored.append((score, product["id"]))
        scored.sort(reverse=True)
        key = f"{category}_{budget_key}"
        results["finder_profiles"][key] = {
            "selected_category": category,
            "predicted_category": predicted_category,
            "selected_cluster": target_cluster,
            "max_price": budget_data["max_price"],
            "recommended_product_ids": [item[1] for item in scored],
            "method": "Random Forest (categoría) + K-Means (afinidad de grupo) + restricción de categoría y presupuesto.",
        }

OUT.write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Recomendaciones exportadas a {OUT}")
print(f"Exactitud de clasificación en test sintético: {accuracy:.3f}")
print(classification_report(y_test, pred, zero_division=0))
print(json.dumps(results["profiles"], ensure_ascii=False, indent=2))
