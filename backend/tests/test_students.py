def _sample_student(sid="CS2401", name="Aarav Sharma", sem=4, sec="A"):
    return {
        "student_id": sid,
        "student_name": name,
        "department": "Computer Science",
        "branch": "CSE",
        "semester": sem,
        "section": sec,
        "attendance": 88.5,
        "internal_marks": 78.0,
        "assignment_marks": 84.0,
        "quiz_marks": 80.0,
        "previous_marks": 76.5,
    }


def test_student_crud_and_duplicate_prevention(auth_client):
    # Create student
    create_res = auth_client.post("/api/students", json=_sample_student())
    assert create_res.status_code == 201
    student = create_res.get_json()["student"]
    pk = student["id"]
    assert student["student_id"] == "CS2401"

    # Duplicate student ID rejected with 409
    dup_res = auth_client.post("/api/students", json=_sample_student())
    assert dup_res.status_code == 409

    # Invalid marks rejected with 400
    bad_payload = _sample_student(sid="CS2402")
    bad_payload["attendance"] = 120
    assert auth_client.post("/api/students", json=bad_payload).status_code == 400

    # Add second student for filter/search tests
    auth_client.post("/api/students", json=_sample_student(sid="EC2402", name="Priya Nair", sem=2, sec="B"))

    # Search
    search_res = auth_client.get("/api/students?search=Priya")
    assert search_res.status_code == 200
    assert search_res.get_json()["pagination"]["total"] == 1

    # Filter by semester
    sem_res = auth_client.get("/api/students?semester=4")
    assert sem_res.get_json()["pagination"]["total"] == 1

    # Update student
    upd_payload = _sample_student(sid="CS2401", name="Aarav Sharma Updated")
    upd_payload["internal_marks"] = 90.0
    upd_res = auth_client.put(f"/api/students/{pk}", json=upd_payload)
    assert upd_res.status_code == 200
    assert upd_res.get_json()["student"]["student_name"] == "Aarav Sharma Updated"
    assert upd_res.get_json()["student"]["latest_academic_record"]["internal_marks"] == 90.0

    # Delete student
    del_res = auth_client.delete(f"/api/students/{pk}")
    assert del_res.status_code == 200
    assert auth_client.get(f"/api/students/{pk}").status_code == 404
