from flask import Flask, request, jsonify
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt_identity
from flask_cors import CORS

app = Flask(__name__)
app.config["SQLALCHEMY_DATABASE_URI"] = "postgresql://user:pass@db:5432/mydb"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["JWT_SECRET_KEY"] = "super-secret-key"

db = SQLAlchemy(app)
bcrypt = Bcrypt(app)
jwt = JWTManager(app)
CORS(app)  # Włączenie CORS


# ========== MODELE ==========

class User(db.Model):
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    login = db.Column(db.String(255), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)


class Task(db.Model):
    __tablename__ = "tasks"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    content = db.Column(db.Text, nullable=False)
    state = db.Column(db.Enum("todo", "in_progress", "done", name="task_state"), nullable=False, default="todo")


# Tworzenie tabel
with app.app_context():
    db.create_all()


# ========== ROUTES ==========

@app.route("/")
def health():
    return jsonify({"msg": "Backend działa ✅"})


# ---------- AUTH ----------

@app.route("/register", methods=["POST"])
def register():
    data = request.json
    if not data.get("email") or not data.get("password"):
        return jsonify({"msg": "Brak danych"}), 400

    if User.query.filter_by(login=data["email"]).first():
        return jsonify({"msg": "Użytkownik istnieje"}), 400

    hashed = bcrypt.generate_password_hash(data["password"]).decode("utf-8")
    user = User(login=data["email"], password=hashed)
    db.session.add(user)
    db.session.commit()
    return jsonify({"msg": "Rejestracja OK"})


@app.route("/login", methods=["POST"])
def login():
    data = request.json
    user = User.query.filter_by(login=data.get("email")).first()

    if not user or not bcrypt.check_password_hash(user.password, data.get("password")):
        return jsonify({"msg": "Błędne dane"}), 401

    # Ważne: identity musi być stringiem!
    token = create_access_token(identity=str(user.id))
    return jsonify({"token": token, "user_id": user.id})


# ---------- TASKS ----------

@app.route("/tasks", methods=["GET"])
@jwt_required()
def get_tasks():
    user_id = int(get_jwt_identity())  # Konwersja z powrotem na int
    tasks = Task.query.filter_by(user_id=user_id).all()
    return jsonify([
        {"id": t.id, "content": t.content, "state": t.state}
        for t in tasks
    ])


@app.route("/tasks", methods=["POST"])
@jwt_required()
def add_task():
    user_id = int(get_jwt_identity())  # Konwersja z powrotem na int
    data = request.json
    print(f"Otrzymano dane: {data}")  # Debug
    print(f"User ID: {user_id}")  # Debug

    if not data or "content" not in data:
        return jsonify({"msg": "Brak pola 'content'"}), 400

    task = Task(user_id=user_id, content=data["content"], state="todo")
    db.session.add(task)
    db.session.commit()
    return jsonify({"msg": "Dodano", "id": task.id})


@app.route("/tasks/<int:task_id>/complete", methods=["PUT"])
@jwt_required()
def complete_task(task_id):
    user_id = int(get_jwt_identity())  # Konwersja z powrotem na int
    task = Task.query.filter_by(id=task_id, user_id=user_id).first()
    if not task:
        return jsonify({"msg": "Nie znaleziono"}), 404
    task.state = "done"
    db.session.commit()
    return jsonify({"msg": "Oznaczono jako ukończone"})


@app.route("/tasks/<int:task_id>", methods=["DELETE"])
@jwt_required()
def delete_task(task_id):
    user_id = int(get_jwt_identity())  # Konwersja z powrotem na int
    task = Task.query.filter_by(id=task_id, user_id=user_id).first()
    if not task:
        return jsonify({"msg": "Nie znaleziono"}), 404
    db.session.delete(task)
    db.session.commit()
    return jsonify({"msg": "Usunięto"})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)