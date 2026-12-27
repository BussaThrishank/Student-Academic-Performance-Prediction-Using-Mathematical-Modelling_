def test_unauthorized_access_blocked(client):
    for endpoint in [
        "/api/auth/me",
        "/api/students",
        "/api/analytics/overview",
        "/api/model/status",
        "/api/predictions",
    ]:
        res = client.get(endpoint)
        assert res.status_code == 401


def test_setup_and_login_flow(client):
    # Initially needs setup
    res = client.get("/api/auth/setup-status")
    assert res.status_code == 200
    assert res.get_json()["needs_setup"] is True

    # Setup fails with short password
    bad = client.post(
        "/api/auth/setup",
        json={"name": "Dr. A", "email": "dr.a@college.edu", "password": "123"},
    )
    assert bad.status_code == 400

    # Valid initial lecturer setup
    ok = client.post(
        "/api/auth/setup",
        json={"name": "Dr. A", "email": "dr.a@college.edu", "password": "SecurePass!99"},
    )
    assert ok.status_code == 201
    assert ok.get_json()["lecturer"]["email"] == "dr.a@college.edu"

    # Second setup attempt must be forbidden
    second = client.post(
        "/api/auth/setup",
        json={"name": "Hacker", "email": "hack@college.edu", "password": "SecurePass!99"},
    )
    assert second.status_code == 403

    # /me returns authenticated lecturer
    me = client.get("/api/auth/me")
    assert me.status_code == 200
    assert me.get_json()["lecturer"]["name"] == "Dr. A"

    # Logout clears session
    out = client.post("/api/auth/logout")
    assert out.status_code == 200
    assert client.get("/api/auth/me").status_code == 401

    # Invalid password login fails
    bad_login = client.post(
        "/api/auth/login",
        json={"email": "dr.a@college.edu", "password": "WrongPassword"},
    )
    assert bad_login.status_code == 401

    # Valid login succeeds
    good_login = client.post(
        "/api/auth/login",
        json={"email": "dr.a@college.edu", "password": "SecurePass!99"},
    )
    assert good_login.status_code == 200
    assert client.get("/api/auth/me").status_code == 200
