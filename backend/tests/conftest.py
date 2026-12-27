import pytest
from app import create_app
from app.extensions import bcrypt, db
from app.models import Lecturer


@pytest.fixture
def app(tmp_path):
    app = create_app("testing")
    app.config["MODEL_STORE_DIR"] = str(tmp_path / "models_store")
    app.config["UPLOAD_STORE_DIR"] = str(tmp_path / "uploads_store")
    with app.app_context():
        db.create_all()
        yield app
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def auth_client(app, client):
    with app.app_context():
        pw_hash = bcrypt.generate_password_hash("HeadPassword123!").decode("utf-8")
        head = Lecturer(
            name="Prof. Head Lecturer",
            email="head@college.edu",
            password_hash=pw_hash,
            role="head",
        )
        db.session.add(head)
        db.session.commit()

    res = client.post(
        "/api/auth/login",
        json={"email": "head@college.edu", "password": "HeadPassword123!"},
    )
    assert res.status_code == 200
    return client
