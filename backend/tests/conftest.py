import pytest
from app import create_app
from app.extensions import db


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
def auth_client(client):
    res = client.post(
        "/api/auth/setup",
        json={
            "name": "Prof. Test Lecturer",
            "email": "lecturer@college.edu",
            "password": "StrongPassword123!",
        },
    )
    assert res.status_code == 201
    return client
