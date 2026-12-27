from app.extensions import bcrypt, db
from app.models import Lecturer


def test_unauthorized_access_blocked(client):
    for endpoint in [
        "/api/auth/me",
        "/api/auth/lecturers",
        "/api/students",
        "/api/analytics/overview",
        "/api/model/status",
        "/api/predictions",
    ]:
        res = client.get(endpoint)
        assert res.status_code == 401


def test_public_signup_disabled_and_head_only_lecturer_creation(app, client):
    # Setup-status reports public registration is disabled
    status = client.get("/api/auth/setup-status")
    assert status.status_code == 200
    assert status.get_json()["public_registration"] is False

    # Public /setup endpoint must always be forbidden
    public_setup = client.post(
        "/api/auth/setup",
        json={"name": "Random User", "email": "rand@college.edu", "password": "Password123!"},
    )
    assert public_setup.status_code == 403

    # Bootstrap Head directly in DB (simulating env var or create_head.py)
    with app.app_context():
        pw_hash = bcrypt.generate_password_hash("HeadPass123!").decode("utf-8")
        db.session.add(
            Lecturer(name="Dr. Head", email="head@college.edu", password_hash=pw_hash, role="head")
        )
        db.session.commit()

    # Invalid login fails
    assert (
        client.post(
            "/api/auth/login", json={"email": "head@college.edu", "password": "wrong"}
        ).status_code
        == 401
    )

    # Head login succeeds
    login_res = client.post(
        "/api/auth/login", json={"email": "head@college.edu", "password": "HeadPass123!"}
    )
    assert login_res.status_code == 200
    assert login_res.get_json()["lecturer"]["role"] == "head"

    # Head creates a new lecturer account
    create_lec = client.post(
        "/api/auth/lecturers",
        json={
            "name": "Prof. Meera",
            "email": "meera@college.edu",
            "password": "LecturerPass123!",
        },
    )
    assert create_lec.status_code == 201
    new_id = create_lec.get_json()["lecturer"]["id"]
    assert create_lec.get_json()["lecturer"]["role"] == "lecturer"

    # Head can list lecturers
    listed = client.get("/api/auth/lecturers")
    assert listed.status_code == 200
    assert len(listed.get_json()["lecturers"]) == 2

    # Logout Head and log in as regular lecturer
    assert client.post("/api/auth/logout").status_code == 200
    lec_login = client.post(
        "/api/auth/login",
        json={"email": "meera@college.edu", "password": "LecturerPass123!"},
    )
    assert lec_login.status_code == 200
    assert lec_login.get_json()["lecturer"]["role"] == "lecturer"

    # Regular lecturer CANNOT list, create, or delete lecturer accounts (403)
    assert client.get("/api/auth/lecturers").status_code == 403
    assert (
        client.post(
            "/api/auth/lecturers",
            json={
                "name": "Unauthorized",
                "email": "unauth@college.edu",
                "password": "Password123!",
            },
        ).status_code
        == 403
    )
    assert client.delete(f"/api/auth/lecturers/{new_id}").status_code == 403
